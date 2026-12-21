import { getCookie } from "@/lib/utils/cookies";
import type { GroupMember, GroupMessage } from "@/lib/api/group-chat";
import { readSSEStream, type SSEEvent } from "@/lib/api/sse";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080/api/v1";

export type TurnRole = "facilitator" | "guest";

/** 会話の1発言の話し手（turn_start のペイロード） */
export interface ConversationTurn {
  key: string;
  role: TurnRole;
  agent_name: string;
  agent_id?: string;
  agent_icon?: string;
}

/** サーバー側で会話が終わった理由（ユーザーの停止では送られない） */
export type ConversationEndReason =
  | "no_guests"
  | "token_limit"
  | "auto_stop"
  | "too_many_failures"
  | "error";

/** POST /plaza/messages/stream の SSE イベント */
export type PlazaStreamEvent =
  | { event: "user_message_saved"; data: GroupMessage }
  | { event: "turn_start"; data: ConversationTurn }
  | { event: "turn_chunk"; data: { key: string; content: string } }
  | { event: "turn_complete"; data: { key: string; message: GroupMessage } }
  | { event: "turn_failed"; data: { key: string; message: string } }
  | { event: "conversation_end"; data: { reason: ConversationEndReason } }
  | { event: "error"; data: { message: string } };

function accessToken(): string | null {
  return (
    getCookie("access_token") ||
    (typeof window !== "undefined" ? localStorage.getItem("access_token") : null)
  );
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({}));
  return body.message || body.error || fallback;
}

/**
 * 広場メンバーの出席（オンライン/オフライン）を切り替える
 *
 * @param memberId group_chat_members.id
 * @returns 切り替え後の全メンバー（オンライン左・オフライン右の表示順）
 * @throws 未認証・通信失敗・メンバー不在の場合
 */
export async function togglePlazaAttendance(memberId: string): Promise<GroupMember[]> {
  const token = accessToken();
  if (!token) throw new Error("認証が必要です");

  const response = await fetch(`${API_BASE_URL}/plaza/members/${memberId}/attendance`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(await errorMessage(response, "在席の切り替えに失敗しました"));
  }
  const data: { members: GroupMember[] } = await response.json();
  return data.members;
}

/** 「新しい話題」の区切り（これより前の発言は司会・ゲストに見せない） */
export interface PlazaTopicBreak {
  id: string;
  created_at: string;
}

/**
 * 「新しい話題で始める」の区切りを入れる
 *
 * 過去ログは残したまま、次の会話から司会とゲストは区切り以降の発言だけを見る。
 * 区切りの後にまだ発言がなければ、サーバーは直前の区切りをそのまま返す。
 *
 * @throws 未認証・通信失敗・広場が未作成の場合
 */
export async function startPlazaTopic(): Promise<PlazaTopicBreak> {
  const token = accessToken();
  if (!token) throw new Error("認証が必要です");

  const response = await fetch(`${API_BASE_URL}/plaza/topic-breaks`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(await errorMessage(response, "新しい話題を始められませんでした"));
  }
  return response.json();
}

/**
 * 広場に発言し、停止するまで続く会話をストリーミングで受け取る
 *
 * サーバーは司会が1発言ごとに次の話し手を決めながら会話を続ける。返り値の関数で接続を切ると会話が止まる。
 *
 * @returns 停止用の関数
 */
export function sendPlazaMessageStream(
  content: string,
  handlers: {
    onEvent: (event: PlazaStreamEvent) => void;
    onError: (error: Error) => void;
    onComplete: () => void;
  }
): () => void {
  const token = accessToken();
  if (!token) {
    handlers.onError(new Error("認証が必要です"));
    return () => {};
  }

  const controller = new AbortController();
  fetch(`${API_BASE_URL}/plaza/messages/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ content }),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(await errorMessage(response, "メッセージの送信に失敗しました"));
      }
      await readSSEStream(response, (e: SSEEvent) =>
        handlers.onEvent(e as PlazaStreamEvent)
      );
      handlers.onComplete();
    })
    .catch((error: Error) => {
      if (error.name !== "AbortError") handlers.onError(error);
    });

  return () => controller.abort();
}
