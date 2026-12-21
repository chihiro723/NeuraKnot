import { useLayoutEffect, useRef, type RefObject } from "react";

/** 並び替えアニメーションの時間(ms) */
const FLIP_DURATION_MS = 280;
const FLIP_EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/**
 * 子要素の並び替えを FLIP（First-Last-Invert-Play）で横方向にアニメーションする
 *
 * 子要素には data-flip-id を付ける。orderKey が変わったときだけ、前回位置との差分を
 * transform で打ち消してから 0 に戻すことで、DOM の入れ替えを滑らかな移動に見せる。
 * prefers-reduced-motion が有効な環境ではアニメーションしない。
 *
 * @param containerRef 子要素を含むコンテナ
 * @param orderKey 並び順を表す文字列（例: id を連結したもの）
 */
export function useFlipReorder(containerRef: RefObject<HTMLElement | null>, orderKey: string) {
  const positions = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, number>();
    container.querySelectorAll<HTMLElement>("[data-flip-id]").forEach((node) => {
      const id = node.dataset.flipId as string;
      const left = node.offsetLeft;
      next.set(id, left);

      const previous = positions.current.get(id);
      if (reduceMotion || previous === undefined || previous === left) return;
      node.animate(
        [{ transform: `translateX(${previous - left}px)` }, { transform: "translateX(0)" }],
        { duration: FLIP_DURATION_MS, easing: FLIP_EASING }
      );
    });
    positions.current = next;
  }, [containerRef, orderKey]);
}
