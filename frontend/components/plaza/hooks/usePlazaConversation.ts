import { useCallback, useEffect, useReducer, useRef } from "react";
import {
  sendPlazaMessageStream,
  type ConversationEndReason,
  type PlazaStreamEvent,
} from "@/lib/api/plaza";
import { showToast } from "@/components/ui/ToastContainer";
import type { Message } from "@/components/chat/ChatWindowClient";
import {
  initialConversationState,
  plazaConversationReducer,
} from "./plaza-conversation-reducer";

const SEND_ERROR_MESSAGE = "メッセージの送信に失敗しました";

/** サーバー側で会話が終わったときの案内（no_guests は司会が会話内で案内するので出さない） */
const END_REASON_MESSAGES: Partial<Record<ConversationEndReason, { message: string; type: "info" | "error" }>> = {
  token_limit: { message: "利用上限に達したため会話を止めました", type: "info" },
  auto_stop: { message: "設定した発言数に達したので、ここで一区切りです。話しかけると再開します", type: "info" },
  too_many_failures: { message: "発言の生成に続けて失敗したため会話を止めました", type: "error" },
  error: { message: "会話を続けられなくなりました", type: "error" },
};

function notifyEvent(e: PlazaStreamEvent) {
  if (e.event === "error") {
    showToast({ message: e.data.message || SEND_ERROR_MESSAGE, type: "error" });
  }
  if (e.event === "conversation_end") {
    const notice = END_REASON_MESSAGES[e.data.reason];
    if (notice) showToast({ ...notice, duration: 4000 });
  }
}

/**
 * 広場の会話（ユーザー発言をきっかけに、停止するまで AI たちが話し続ける）の送受信を管理する
 *
 * 会話中に送信すると、いまの会話を止めて新しい発言から会話をやり直す（割り込み）。
 *
 * @param initialMessages SSR で取得した履歴
 * @returns メッセージ・生成中の発言・会話中フラグと、送信・停止関数
 */
export function usePlazaConversation(initialMessages: Message[]) {
  const [state, dispatch] = useReducer(
    plazaConversationReducer,
    initialMessages,
    initialConversationState
  );
  const abortRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    abortRef.current?.();
    abortRef.current = null;
    dispatch({ type: "stop" });
  }, []);

  useEffect(() => () => abortRef.current?.(), []);

  const send = useCallback(
    (content: string) => {
      stop();
      dispatch({
        type: "start",
        message: {
          id: `temp-${Date.now()}`,
          content,
          sender_type: "user",
          sender_id: "current-user",
          created_at: new Date().toISOString(),
          tool_usages: [],
        },
      });

      abortRef.current = sendPlazaMessageStream(content, {
        onEvent: (event) => {
          notifyEvent(event);
          dispatch({ type: "event", event });
        },
        onError: (error) => {
          console.error("Plaza streaming error:", error);
          showToast({ message: error.message || SEND_ERROR_MESSAGE, type: "error" });
          dispatch({ type: "fail" });
        },
        onComplete: () => dispatch({ type: "finish" }),
      });
    },
    [stop]
  );

  return { ...state, send, stop };
}
