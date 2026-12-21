import type { Message } from "@/components/chat/ChatWindowClient";
import type { GroupMessage } from "@/lib/api/group-chat";
import type { ConversationTurn, PlazaStreamEvent } from "@/lib/api/plaza";

/** 生成中の発言（ストリーミング表示用） */
export interface LiveTurn {
  turn: ConversationTurn;
  content: string;
}

export interface PlazaConversationState {
  messages: Message[];
  live: LiveTurn | null;
  /** 会話が続いている（停止されるかサーバーが終えるまで true） */
  isRunning: boolean;
  /** 楽観的に追加したユーザー発言の一時 ID（保存確定で null） */
  pendingUserMessageId: string | null;
}

export type PlazaConversationAction =
  | { type: "start"; message: Message }
  | { type: "event"; event: PlazaStreamEvent }
  /** ユーザーの停止・割り込み。保存済みの発言は残し、生成途中の発言は捨てる（保存されないため） */
  | { type: "stop" }
  /** 送信自体の失敗 */
  | { type: "fail" }
  /** ストリームが閉じた */
  | { type: "finish" };

export function initialConversationState(messages: Message[]): PlazaConversationState {
  return { messages, live: null, isRunning: false, pendingUserMessageId: null };
}

export function toChatMessage(msg: GroupMessage): Message {
  return {
    id: msg.id,
    content: msg.content,
    sender_type: msg.sender_type,
    sender_id: msg.sender_id,
    sender_name: msg.sender_name,
    sender_icon: msg.sender_icon,
    created_at: msg.created_at,
    tool_usages: [],
  };
}

function appendMessage(messages: Message[], msg: Message): Message[] {
  if (messages.some((m) => m.id === msg.id)) return messages;
  return [...messages, msg];
}

function clearLive(live: LiveTurn | null, key: string): LiveTurn | null {
  return live?.turn.key === key ? null : live;
}

/** 未保存のユーザー発言を取り消して会話を終える */
function endWithFailure(state: PlazaConversationState): PlazaConversationState {
  return {
    ...state,
    messages: state.messages.filter((m) => m.id !== state.pendingUserMessageId),
    pendingUserMessageId: null,
    live: null,
    isRunning: false,
  };
}

function reduceStreamEvent(
  state: PlazaConversationState,
  e: PlazaStreamEvent
): PlazaConversationState {
  switch (e.event) {
    case "user_message_saved":
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === state.pendingUserMessageId ? toChatMessage(e.data) : m
        ),
        pendingUserMessageId: null,
      };
    case "turn_start":
      return { ...state, live: { turn: e.data, content: "" } };
    case "turn_chunk":
      if (state.live?.turn.key !== e.data.key) return state;
      return { ...state, live: { ...state.live, content: state.live.content + e.data.content } };
    case "turn_complete":
      return {
        ...state,
        messages: appendMessage(state.messages, toChatMessage(e.data.message)),
        live: clearLive(state.live, e.data.key),
      };
    case "turn_failed":
      return { ...state, live: clearLive(state.live, e.data.key) };
    case "conversation_end":
      return { ...state, live: null, isRunning: false };
    case "error":
      return endWithFailure(state);
  }
}

export function plazaConversationReducer(
  state: PlazaConversationState,
  action: PlazaConversationAction
): PlazaConversationState {
  switch (action.type) {
    case "start":
      return {
        ...state,
        messages: [...state.messages, action.message],
        live: null,
        isRunning: true,
        pendingUserMessageId: action.message.id,
      };
    case "event":
      return reduceStreamEvent(state, action.event);
    case "fail":
      return endWithFailure(state);
    case "stop":
    case "finish":
      return { ...state, live: null, isRunning: false };
  }
}
