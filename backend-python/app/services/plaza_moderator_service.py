"""
広場の司会（ターンテイキング判断）

広場の会話は事前に順番を決めず、1発言ごとに司会が直前の発言を解釈して
「次に誰が話すのが一番自然か」を決める（本物の雑談と同じ流れ）。
ここでは次の話し手と、その人に期待する役回り（進行メモ）だけを構造化して返す。
実際の発話（司会・ゲスト）は Go 側が既存のストリーミング API で生成する。
"""
import json
import logging
from typing import List, Optional

from langchain_core.messages import HumanMessage, SystemMessage

from app.core.exceptions import LLMAPIError
from app.core.llm_factory import LLMFactory
from app.models.request import MessageItem, PlazaDirectorSettings, PlazaGuest
from app.models.response import PlazaNextTurnResponse, TokenUsage

logger = logging.getLogger(__name__)

# 毎ターン呼ぶため、速くて安いモデルを使う（llm_pricing に単価登録済み）。
# token_usage 経由で Go 側のコスト記録にも反映される。
DIRECTOR_PROVIDER = "openai"
DIRECTOR_MODEL = "gpt-4.1-mini"
DIRECTOR_TEMPERATURE = 0.7
DIRECTOR_MAX_TOKENS = 300

# 司会自身を話し手に選ぶときの ID（Go 側の facilitatorSpeakerID と一致させる）
FACILITATOR_ID = "facilitator"

# プロンプトに含める直近メッセージ数・1件あたりの最大文字数（長文で判断が鈍るのを防ぐ）
MAX_HISTORY_MESSAGES = 16
MAX_HISTORY_CHARS = 400
MAX_GUEST_DESCRIPTION_CHARS = 160

# 会話モードごとの話し手の選び方（Go 側の groupchat.PlazaMode と一致させる）
MODE_RULES = {
    "casual": "自由な雑談。流れで自然に話し手を回す",
    "debate": "討論。反対の立場のゲスト同士が反論し合う流れを優先し、論点が散らかったら司会に整理させる",
    "brainstorm": "ブレスト。直前の案に乗っかれそうなゲスト、まだ案を出していないゲストを優先する",
    "consult": "{user}さんの相談会。{user}さんの悩みに具体的なアドバイスができるゲストを優先し、ゲスト同士の雑談に流れすぎたら司会に戻させる",
}

# ユーザーへの振り頻度ごとの司会の使い方（Go 側の groupchat.UserInvolvement と一致させる）
INVOLVEMENT_RULES = {
    "watch": "{user}さんは観覧中。司会を「{user}さんに振る」目的では選ばない",
    "sometimes": "ときどき司会から{user}さんに話を振らせてよい",
    "often": "{user}さんが主役。数発言に1回は司会を選び、{user}さんに話を振らせる",
}

DIRECTOR_SYSTEM_PROMPT = (
    "あなたは雑談の場「広場」の司会です。参加者はユーザー（主役）と複数の AI ゲスト。"
    "あなたの仕事は、直前の発言を読んで話の流れを解釈し、次に誰が話すと会話が一番自然に・面白く続くかを決めることです。"
    "台本や順番はありません。本物のグループの雑談のように、流れで次の話し手が決まります。"
)


def _decide_function(candidate_ids: List[str]) -> dict:
    """候補 ID だけを enum に持つ function 定義（LLM が候補外を選べないようにする）"""
    return {
        "name": "decide_next_speaker",
        "description": "次に話す人を1人決める",
        "parameters": {
            "type": "object",
            "properties": {
                "next_speaker": {
                    "type": "string",
                    "enum": candidate_ids,
                    "description": f"次の話し手の id。司会自身が話すなら \"{FACILITATOR_ID}\"",
                },
                "intent": {
                    "type": "string",
                    "description": "その人にこの流れで期待する役回り（例:「Aの意見に経験者として反論」）。80文字以内",
                },
            },
            "required": ["next_speaker", "intent"],
        },
    }


class PlazaModeratorService:
    """広場の次の話し手を決めるサービス"""

    async def decide_next_turn(
        self,
        user_name: str,
        conversation: List[MessageItem],
        online_guests: List[PlazaGuest],
        last_speaker_id: Optional[str],
        settings: Optional[PlazaDirectorSettings] = None,
    ) -> PlazaNextTurnResponse:
        """
        直前の発言までの流れから、次の話し手を1人決める

        Args:
            user_name: ユーザーの表示名
            conversation: 直近の会話（古い順・最後が直前の発言）
            online_guests: 話し手にできるオンラインのエージェント
            last_speaker_id: 直前の話し手（同じ人が連続しないよう候補から外す）
            settings: 会話モード・ユーザーへの振り頻度・テーマ（省略時は雑談の既定値）

        Returns:
            次の話し手（候補内の id であることを保証）と進行メモ

        Raises:
            LLMAPIError: LLM 呼び出しまたは応答解析に失敗した場合
        """
        candidates = self._candidate_ids(online_guests, last_speaker_id)
        prompt = self._build_prompt(
            user_name, conversation, online_guests, last_speaker_id, settings or PlazaDirectorSettings()
        )
        response = await self._invoke(prompt, candidates)
        args = self._parse_arguments(response)

        next_speaker = str(args.get("next_speaker", ""))
        if next_speaker not in candidates:
            raise LLMAPIError(DIRECTOR_PROVIDER, "司会が候補外の話し手を選びました")
        return PlazaNextTurnResponse(
            next_speaker=next_speaker,
            intent=str(args.get("intent", "")).strip(),
            token_usage=self._extract_token_usage(response),
        )

    @staticmethod
    def _candidate_ids(guests: List[PlazaGuest], last_speaker_id: Optional[str]) -> List[str]:
        """直前の話し手を除いた候補（同じ人が2回続けて話すのは不自然なため）"""
        ids = [g.id for g in guests] + [FACILITATOR_ID]
        return [i for i in ids if i != last_speaker_id]

    async def _invoke(self, prompt: str, candidates: List[str]):
        function = _decide_function(candidates)
        try:
            llm = LLMFactory.create_llm(
                provider=DIRECTOR_PROVIDER,
                model=DIRECTOR_MODEL,
                temperature=DIRECTOR_TEMPERATURE,
                max_tokens=DIRECTOR_MAX_TOKENS,
                streaming=False,
            )
            bound = llm.bind(functions=[function], function_call={"name": function["name"]})
            return await bound.ainvoke(
                [SystemMessage(content=DIRECTOR_SYSTEM_PROMPT), HumanMessage(content=prompt)]
            )
        except Exception as e:
            logger.error(f"Plaza director LLM error: {e}")
            raise LLMAPIError(DIRECTOR_PROVIDER, "次の話し手の判断に失敗しました")

    @staticmethod
    def _parse_arguments(response) -> dict:
        function_call = getattr(response, "additional_kwargs", {}).get("function_call")
        if not function_call:
            raise LLMAPIError(DIRECTOR_PROVIDER, "司会の応答形式が不正です")
        try:
            return json.loads(function_call["arguments"])
        except (KeyError, json.JSONDecodeError) as e:
            logger.error(f"Failed to parse plaza director response: {e}")
            raise LLMAPIError(DIRECTOR_PROVIDER, "司会の応答の解析に失敗しました")

    @staticmethod
    def _extract_token_usage(response) -> Optional[TokenUsage]:
        usage = getattr(response, "usage_metadata", None)
        if not usage:
            return None
        return TokenUsage(
            prompt=usage.get("input_tokens", 0),
            completion=usage.get("output_tokens", 0),
            total=usage.get("total_tokens", 0),
            provider=DIRECTOR_PROVIDER,
            model=DIRECTOR_MODEL,
        )

    @staticmethod
    def _truncate(text: str, limit: int) -> str:
        text = text.strip().replace("\n", " ")
        return text if len(text) <= limit else text[:limit] + "…"

    def _format_history(self, messages: List[MessageItem], user_name: str) -> str:
        lines = []
        for msg in messages[-MAX_HISTORY_MESSAGES:]:
            if msg.sender_type == "user":
                speaker = f"{msg.sender_name or user_name}（ユーザー）"
            elif msg.sender_type == "facilitator":
                speaker = "司会（あなた）"
            else:
                speaker = f"{msg.sender_name or 'AI'}（ゲスト）"
            lines.append(f"{speaker}: {self._truncate(msg.content, MAX_HISTORY_CHARS)}")
        return "\n".join(lines)

    def _format_guests(self, guests: List[PlazaGuest], last_speaker_id: Optional[str]) -> str:
        lines = []
        for g in guests:
            desc = self._truncate(g.description, MAX_GUEST_DESCRIPTION_CHARS) if g.description else "（紹介文なし）"
            note = "（直前に話したので今回は選べない）" if g.id == last_speaker_id else ""
            lines.append(f"- id: {g.id} / 名前: {g.name}{note} / 人物像: {desc}")
        return "\n".join(lines)

    def _build_prompt(
        self,
        user_name: str,
        conversation: List[MessageItem],
        online_guests: List[PlazaGuest],
        last_speaker_id: Optional[str],
        settings: PlazaDirectorSettings,
    ) -> str:
        return (
            f"【今回の場の設定】\n{self._format_settings(settings, user_name)}\n\n"
            f"【ここまでの会話（最後が直前の発言）】\n{self._format_history(conversation, user_name)}\n\n"
            f"【いま話せるゲスト】\n{self._format_guests(online_guests, last_speaker_id)}\n\n"
            "【次の話し手の決め方】\n"
            "- まず直前の発言が何を言っていて、誰に向けたものか・何を引き出しそうかを解釈する\n"
            "- 直前の発言で名指しされた人・問いかけられた人が最優先（特に司会が振った相手は必ずその人）\n"
            "- 次点は、反論や補足をしたくなる立場・経験の人。しばらく話していないゲストにも出番を回す\n"
            f"- 司会（\"{FACILITATOR_ID}\"）は盛り上げ役として積極的に出てよい: "
            "面白い発言・鋭い発言が出て拾うと盛り上がる、意見が割れて煽ると面白い、話が平坦・堂々巡り・脱線した、"
            f"{user_name}さんに話を振りたい、話題を変えたい、など。ゲスト同士の掛け合いが2回続いたら司会を強く検討する\n"
            "- ただしゲスト同士が名指しで掛け合っている最中は、その流れを切らずに相手のゲストを選ぶ\n"
            "- intent には、その人がこの流れで何をすると会話が転がるかを具体的に書く"
            "（司会なら「Bの『〇〇』を拾っていじり、Cに△△を振る」のように拾う発言と振る相手まで）\n"
        )

    @staticmethod
    def _format_settings(settings: PlazaDirectorSettings, user_name: str) -> str:
        """モード・振り頻度・テーマを判断のルールとして書き出す（未知の値は既定に寄せる）"""
        mode = MODE_RULES.get(settings.mode, MODE_RULES["casual"])
        involvement = INVOLVEMENT_RULES.get(settings.user_involvement, INVOLVEMENT_RULES["sometimes"])
        lines = [
            f"- 会話モード: {mode.format(user=user_name)}",
            f"- {involvement.format(user=user_name)}",
        ]
        if settings.topic:
            lines.append(f"- テーマ: 「{settings.topic}」。大きく脱線したら司会に戻させる")
        lines.append("- 下の「決め方」と食い違うときは、この場の設定を優先する")
        return "\n".join(lines)
