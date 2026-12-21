import { useRef, useEffect } from "react";

/**
 * チャット欄のスクロール制御（1対1・グループ共通）
 *
 * 動かすのは初回表示（最下部へ）と、利用者が送信したとき（呼び出し側の scrollToBottom）だけ。
 * AI の生成や新着では画面を動かさない（読んでいる位置が勝手に変わらないようにするため）。
 */
export function useChatScroll(messagesLength: number, chatId: string) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isInitialLoadRef = useRef(true);

  // 初回読み込み時のみスクロール（messages が初めて設定された時）
  useEffect(() => {
    // チャットIDが変わったらフラグをリセット
    isInitialLoadRef.current = true;
  }, [chatId]);

  // 初回メッセージ読み込み時のみ最下部にスクロール
  useEffect(() => {
    if (messagesLength > 0 && isInitialLoadRef.current) {
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "instant" });
      });
      isInitialLoadRef.current = false;
    }
  }, [messagesLength]);

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior });
    });
  };

  return {
    messagesEndRef,
    messagesContainerRef,
    scrollToBottom,
  };
}
