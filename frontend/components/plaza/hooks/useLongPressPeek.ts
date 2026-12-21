import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/** 長押しと判定するまでの時間(ms) */
const LONG_PRESS_MS = 450;
/** 長押し成立時の振動(ms) */
const LONG_PRESS_VIBRATION_MS = 12;

/**
 * モバイルの長押しで対象を「覗き見」表示する（切れた名前の確認用）
 *
 * 長押しが成立した直後の click は consumeClick() で握りつぶし、タップ操作と区別する。
 * 覗き見中は containerRef の外をタッチすると閉じる。
 *
 * @param containerRef 外側タップ判定の基準要素
 * @param enabled モバイルのときだけ true
 */
export function useLongPressPeek<T>(containerRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const [target, setTarget] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClick = useRef(false);

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const start = useCallback(
    (item: T) => {
      if (!enabled) return;
      suppressClick.current = false;
      cancel();
      timer.current = setTimeout(() => {
        suppressClick.current = true;
        setTarget(item);
        navigator.vibrate?.(LONG_PRESS_VIBRATION_MS);
      }, LONG_PRESS_MS);
    },
    [enabled, cancel]
  );

  const consumeClick = useCallback(() => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return true;
    }
    setTarget(null);
    return false;
  }, []);

  const dismiss = useCallback(() => setTarget(null), []);

  useEffect(() => {
    if (!enabled || target === null) return;
    const onOutside = (e: Event) => {
      if (!containerRef.current?.contains(e.target as Node)) setTarget(null);
    };
    document.addEventListener("touchstart", onOutside, { passive: true });
    document.addEventListener("click", onOutside);
    return () => {
      document.removeEventListener("touchstart", onOutside);
      document.removeEventListener("click", onOutside);
    };
  }, [enabled, target, containerRef]);

  useEffect(() => cancel, [cancel]);

  return { target, start, cancel, consumeClick, dismiss };
}
