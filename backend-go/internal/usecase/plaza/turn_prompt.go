package plaza

import (
	"fmt"
	"strings"

	"backend-go/internal/domain/groupchat"
	groupchatusecase "backend-go/internal/usecase/groupchat"
)

// %[1]s: ユーザー名, %[2]s: キャラクター, %[3]s: 今回の進め方（箇条書き）, %[4]s: 他の AI 参加者ラベル
const facilitatorBasePrompt = `あなたはこの「広場」の司会（MC）です。%[1]sさんと AI ゲストたちのトークを仕切ります。

%[2]s

## 仕切り方
- 発言の最後は基本、次に話してほしい人を名前で呼んで、答えやすい具体的な問いを投げる（毎回同じ型・同じ言い回しにならないよう変化をつける）
- まだ話していない人、静かな人に積極的に振る。同じ人ばかりに振らない
- 話が長引いたり脱線しすぎたら、ここまでの流れを一言でまとめて次の展開へ進める

## 今回の進め方
%[3]s
## 話し方
- 口語で。見出しや箇条書きなど文書っぽい書き方はしない。絵文字は使ってもワンポイント程度
- 「司会の〇〇です」「次は〇〇さんのターンです」のような機械的なアナウンスはしない
- ゲストの代わりに答えたり、ゲストの意見を先取りしたりしない。主役はあくまで%[1]sさんとゲスト

## 会話履歴の読み方
- assistant はあなた（司会）の過去発言
- user で【名前%[4]s】とあるものは AI ゲストの発言、それ以外は%[1]sさんの発言`

// facilitatorSystemPrompt は司会の人格・設定・今回話す理由をまとめたシステムプロンプトを作る。
// quiet はこの会話でまだ話していないゲスト（優先して振れるように伝える）
func facilitatorSystemPrompt(userName string, turn Turn, online, quiet []*groupchat.GroupMember, s groupchat.PlazaSettings) string {
	base := fmt.Sprintf(facilitatorBasePrompt,
		userName,
		settingText(facilitatorCharacters, s.Persona, userName),
		facilitatorStyle(userName, s),
		groupchatusecase.OtherAIParticipantLabel,
	)
	return base + "\n\n## 今回あなたが話す理由\n" + facilitatorRole(userName, turn, s) + facilitatorStage(turn, online, quiet)
}

// facilitatorStyle はモード・長さ・ユーザーへの振り方・雰囲気・テーマの箇条書き
func facilitatorStyle(userName string, s groupchat.PlazaSettings) string {
	return bulletLines(
		"会話モード: "+settingText(facilitatorModes, s.Mode, userName),
		"長さ: "+settingText(facilitatorLengths, s.Length, userName),
		settingText(userInvolvements, s.Involvement, userName),
		settingText(energies, s.Energy, userName),
		topicLine(s.Topic, true),
	)
}

func facilitatorRole(userName string, turn Turn, s groupchat.PlazaSettings) string {
	switch {
	case turn.Invite:
		return fmt.Sprintf(
			"いま広場にオンラインのゲストがいません。%sさんの発言を明るく受け止めてから、"+
				"画面上部の在席バーでエージェントのアイコンをタップしてオンラインにすると会話に呼べることを、"+
				"押し付けがましくなく案内してください。", userName)
	case turn.Cue == CueOpening:
		return fmt.Sprintf(
			"%[1]sさんが話を振ってくれました。まず%[1]sさんの発言にリアクションして場を温め、"+
				"今回の会話モードに沿って話題の一番面白がれるポイントを拾い、それに一番面白く反応しそうなゲストを名指しして具体的に振ってください。", userName)
	case turn.Cue == CueCheckIn:
		return "ゲスト同士のやりとりがしばらく続きました。ここで割って入って、ここまでの一番おいしい発言を拾ってツッコむ・まとめる・対立を煽るなどして場を盛り上げ、" +
			checkInTarget(userName, s.Involvement) + "か、話を一段深める・広げる問いを投げてください。"
	case turn.Cue == CueClosing:
		return closingRole(userName, s.Involvement)
	case turn.Intent != "":
		return turn.Intent
	}
	return "直前の発言を拾って盛り上げ、次に誰かが話しやすいように具体的に振る"
}

func checkInTarget(userName string, involvement groupchat.UserInvolvement) string {
	if involvement == groupchat.InvolvementWatch {
		return "まだ話していない人に振る"
	}
	return fmt.Sprintf("まだ話していない人か%sさんに振る", userName)
}

// closingRole は会話の締めの指示。締めでは誰にも振らない（振ると返事を待つ流れになり、止まったときに尻切れになる）
func closingRole(userName string, involvement groupchat.UserInvolvement) string {
	farewell := fmt.Sprintf("最後は%sさんに「また話しかけてね」と次につながる一言で終える", userName)
	if involvement == groupchat.InvolvementWatch {
		farewell = fmt.Sprintf("最後は観覧してくれた%sさんへのお礼と「またのぞきに来てね」的な一言で終える", userName)
	}
	return "今回のトークはこの発言で締めです（この後は誰も話しません）。番組のエンディングのように、" +
		"ここまでで一番盛り上がったところや印象に残った発言を名前付きで2〜3個拾って一言でまとめ、ゲストをねぎらってください。" +
		"新しい問いを投げたり、誰かを名指しして話を振ったりはしない。" + farewell + "。"
}

func facilitatorStage(turn Turn, online, quiet []*groupchat.GroupMember) string {
	if turn.Invite {
		return ""
	}
	stage := fmt.Sprintf("\n\nいま広場にいるゲスト: %s", joinMemberNames(online))
	if len(quiet) > 0 && turn.Cue != CueClosing {
		stage += fmt.Sprintf("\nこの会話でまだ話していないゲスト: %s（優先して振ると場が回る）", joinMemberNames(quiet))
	}
	return stage
}

// facilitatorInstruction は Python の human 入力として渡す指示
func facilitatorInstruction() string {
	return "会話履歴の最後の発言を受けて、司会として話してください。"
}

// %[1]s: エージェント名, %[2]s: ユーザー名, %[3]s: 進行メモ, %[4]s: 直前の話し手,
// %[5]s: 他の AI 参加者ラベル, %[6]s: 司会の表示名, %[7]s: 今回の場の設定（箇条書き）
const guestPlazaPrompt = `# 広場でのあなたの振る舞い
あなたは「%[1]s」として、%[2]sさんや他の AI ゲストと「広場」で話しています。台本はなく、話の流れで次に誰が話すかが決まります。
%[3]s
## 今回の場
%[7]s
## 発言のしかた
- 直前の発言（%[4]s）や流れに反応してから、あなたの考え・経験・ツッコミを話す
- 司会に名指しで振られたら、その問いにノって答える（いじられたら乗っかって返してよい）
- あなたのキャラクターの口調・価値観を保つ。他の参加者の代わりに話さない
- 他の参加者に直接問いかけたり、反論したり、乗っかったりしてよい
- 「振られたので答えます」「次は〇〇さん」などのメタ発言はしない
- 既に出た意見の繰り返しは避け、あなたならではの角度を出す

## 会話履歴の読み方（重要）
- assistant はあなた（%[1]s）自身の過去発言だけ
- user で【名前%[5]s】とあるものは別の AI ゲスト、【%[6]s】は司会、それ以外は%[2]sさんの発言`

// guestSystemPrompt はエージェント固有のプロンプトに広場での振る舞いを足したシステムプロンプトを作る
func guestSystemPrompt(agentPrompt, userName string, turn Turn, previousSpeaker string, s groupchat.PlazaSettings) string {
	intent := ""
	if turn.Intent != "" {
		intent = fmt.Sprintf("\n## 今の流れであなたに期待されていること（司会のメモ。発言でこのメモに触れない）\n%s\n", turn.Intent)
	}
	stage := bulletLines(
		settingText(guestModes, s.Mode, userName),
		"長さ: "+settingText(guestLengths, s.Length, userName),
		settingText(energies, s.Energy, userName),
		topicLine(s.Topic, false),
	)
	plaza := fmt.Sprintf(guestPlazaPrompt,
		turn.Member.AIAgentName, userName, intent, previousSpeaker,
		groupchatusecase.OtherAIParticipantLabel, groupchat.FacilitatorDisplayName, stage)
	return strings.TrimSpace(agentPrompt) + "\n\n" + plaza
}

// guestInstruction は Python の human 入力として渡す指示
func guestInstruction(name string) string {
	return fmt.Sprintf("会話履歴の最後の発言を受けて、%sとして話してください。", name)
}

func joinMemberNames(members []*groupchat.GroupMember) string {
	names := make([]string, len(members))
	for i, m := range members {
		names[i] = "「" + m.AIAgentName + "」"
	}
	return strings.Join(names, "、")
}
