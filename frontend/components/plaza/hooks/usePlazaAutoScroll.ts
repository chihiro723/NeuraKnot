import { useCallback, useEffect, useRef } from "react";

/**
 * 広場のメッセージ欄のスクロール制御
 *
 * 動かすのは初回表示（最下部へ）と、利用者が送信したときだけ。
 * AI の生成や新着では画面を動かさない（読んでいる位置が勝手に変わらないようにするため）。
 */
export function usePlazaAutoScroll() {
  const containerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior, block: "end" }));
  }, []);

  useEffect(() => {
    scrollToBottom("instant");
  }, [scrollToBottom]);

  return { containerRef, endRef, scrollToBottom };
}
