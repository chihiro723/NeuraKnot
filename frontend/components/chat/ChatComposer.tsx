"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Send, Smile, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useIsMobile } from "@/lib/hooks/useResponsive";
import { StampPicker } from "./StampPicker";

/** 自動で伸ばす入力欄の最大行数と1行の高さ(px) */
const MAX_TEXTAREA_LINES = 10;
const LINE_HEIGHT = 24;

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  /** 入力・送信ともに不可（生成中など） */
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
}

/**
 * チャット共通の入力ボックス（1対1・広場で同じ UI/UX）
 *
 * Cmd/Ctrl+Enter で送信、Enter は改行。内容に合わせて高さを最大 10 行まで伸ばす。
 * ref で textarea にフォーカスできる。
 */
export const ChatComposer = forwardRef<HTMLTextAreaElement, ChatComposerProps>(
  function ChatComposer(
    { value, onChange, onSend, disabled = false, placeholder, maxLength },
    ref
  ) {
    const isMobile = useIsMobile();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [showStampPicker, setShowStampPicker] = useState(false);
    const canSend = value.trim().length > 0 && !disabled;

    useImperativeHandle(ref, () => textareaRef.current as HTMLTextAreaElement);

    useLayoutEffect(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, LINE_HEIGHT * MAX_TEXTAREA_LINES)}px`;
    }, [value]);

    const closeStampPicker = useCallback(() => setShowStampPicker(false), []);
    useStampPickerOutsideClick(showStampPicker, closeStampPicker);

    const handleSend = useCallback(() => {
      if (canSend) onSend();
    }, [canSend, onSend]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSend();
      }
    };

    return (
      <div className="flex-shrink-0 px-3 pt-0 pb-3 bg-gray-50 md:px-4 md:pb-4 dark:bg-gray-900">
        <div className="relative w-full">
          <div
            className={cn(
              "flex flex-col gap-2 px-4 py-3 bg-gray-50 rounded-2xl border border-gray-300 dark:bg-gray-700 dark:border-gray-600",
              "transition-all duration-200 focus-within:ring-2 focus-within:ring-green-500 dark:focus-within:ring-emerald-500 focus-within:border-green-500 dark:focus-within:border-emerald-500"
            )}
          >
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                placeholder ??
                (isMobile ? "メッセージを入力..." : "メッセージを入力...（Cmd/Ctrl+Enterで送信）")
              }
              maxLength={maxLength}
              className={cn(
                "px-0 py-0 w-full bg-transparent border-0 resize-none",
                "overflow-y-auto overflow-x-hidden focus:outline-none",
                "text-base placeholder-gray-500 text-gray-900 dark:placeholder-gray-400 dark:text-gray-100"
              )}
              rows={1}
              inputMode="text"
              enterKeyHint="send"
              style={{ minHeight: "32px", lineHeight: `${LINE_HEIGHT}px` }}
              disabled={disabled}
            />

            <div className="flex justify-between items-center pt-1 border-t border-gray-200 dark:border-gray-600">
              <div className="flex gap-1 items-center">
                <button
                  type="button"
                  className="p-1.5 text-gray-400 rounded-lg transition-colors dark:text-gray-500 hover:text-green-500 dark:hover:text-emerald-500 hover:bg-gray-100 dark:hover:bg-gray-600"
                  aria-label="ファイルを添付"
                >
                  <Paperclip className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  data-smile-button
                  onClick={() => setShowStampPicker((open) => !open)}
                  className={cn(
                    "p-1.5 rounded-lg transition-colors",
                    showStampPicker
                      ? "text-green-500 bg-green-50 dark:text-emerald-500 dark:bg-green-500/10"
                      : "text-gray-400 dark:text-gray-500 hover:text-green-500 dark:hover:text-emerald-500 hover:bg-gray-100 dark:hover:bg-gray-600"
                  )}
                  aria-label="スタンプを選択"
                >
                  <Smile className="w-5 h-5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleSend}
                disabled={!canSend}
                className={cn(
                  "px-4 py-1.5 rounded-xl transition-all duration-200 disabled:cursor-not-allowed flex items-center gap-1.5",
                  canSend
                    ? "text-white bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 shadow-sm hover:shadow-md shadow-green-500/40 dark:from-green-500 dark:to-emerald-600 dark:hover:from-green-600 dark:hover:to-emerald-700"
                    : "text-gray-400 bg-gray-200 dark:text-gray-500 dark:bg-gray-600"
                )}
              >
                <Send className="w-4 h-4" />
                <span className="text-sm font-medium">送信</span>
              </button>
            </div>
          </div>

          {showStampPicker && (
            <StampPicker
              onSelectStamp={(stamp) => onChange(value + stamp)}
              onClose={closeStampPicker}
            />
          )}
        </div>
      </div>
    );
  }
);

/** スタンプピッカーの外側クリックで閉じる */
function useStampPickerOutsideClick(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest("[data-stamp-picker]") && !target.closest("[data-smile-button]")) {
        close();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, close]);
}
