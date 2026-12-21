import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";
import { Mic } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/** 司会の表示名（backend-go の groupchat.FacilitatorDisplayName と一致させる） */
export const FACILITATOR_DISPLAY_NAME = "司会";

const markdownComponents: Components = {
  a: ({ node, ...props }) => (
    <a {...props} target="_blank" rel="noopener noreferrer" />
  ),
};

interface FacilitatorMessageProps {
  content: string;
  /** 表示する時刻。生成中は undefined */
  timeLabel?: string;
  /** 生成中（本文がまだ無い場合はタイピング表示） */
  isStreaming?: boolean;
}

/**
 * 広場の司会の発言。エージェントの発言と区別できるよう専用のアイコン・配色で表示する
 */
export function FacilitatorMessage({
  content,
  timeLabel,
  isStreaming = false,
}: FacilitatorMessageProps) {
  return (
    <div className="flex items-start space-x-2 w-full md:space-x-3">
      <div
        className="flex flex-shrink-0 justify-center items-center w-8 h-8 text-white bg-gradient-to-br from-amber-400 to-orange-500 rounded-full shadow-md md:w-10 md:h-10 shadow-orange-500/30"
        aria-hidden
      >
        <Mic className="w-4 h-4 md:w-5 md:h-5" />
      </div>

      <div className="flex overflow-hidden flex-col space-y-1 min-w-0 max-w-full">
        <span className="flex gap-1.5 items-center text-xs font-medium text-gray-600 md:text-sm dark:text-gray-400">
          {FACILITATOR_DISPLAY_NAME}
          <span className="px-1.5 py-px text-[10px] font-semibold tracking-wide text-orange-700 bg-orange-100 rounded dark:text-orange-300 dark:bg-orange-950/60">
            MC
          </span>
        </span>

        <div className="flex space-x-1 min-w-0 max-w-full">
          <div
            className={cn(
              "overflow-hidden px-3 py-2 min-w-0 max-w-full break-words rounded-2xl rounded-tl-sm border shadow-sm md:px-4 md:py-3",
              "text-gray-900 bg-amber-50 border-amber-200 dark:text-gray-100 dark:bg-amber-950/30 dark:border-amber-900/60"
            )}
            style={{ wordBreak: "break-word", overflowWrap: "anywhere" }}
          >
            {content ? (
              <div className="max-w-full text-sm leading-relaxed break-words lg:text-base markdown-chat">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {content}
                </ReactMarkdown>
              </div>
            ) : (
              <TypingDots />
            )}
          </div>
          {!isStreaming && timeLabel && (
            <span className="flex-shrink-0 self-end pb-1 text-[10px] md:text-xs text-gray-500 dark:text-gray-400">
              {timeLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** 生成開始〜最初のチャンクまでのタイピング表示 */
export function TypingDots() {
  return (
    <div className="flex justify-center py-1 space-x-1" aria-label="入力中">
      {[0, 0.1, 0.2].map((delay) => (
        <span
          key={delay}
          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce dark:bg-gray-500"
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </div>
  );
}
