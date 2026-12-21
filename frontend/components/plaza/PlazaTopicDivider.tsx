"use client";

import { MessageSquarePlus } from "lucide-react";

interface PlazaTopicDividerProps {
  /** ログの末尾（まだ誰も話していない）なら案内を添える */
  isLatest: boolean;
}

/**
 * ログ上の「ここから新しい話題」の区切り線。これより上の発言は司会とゲストに見えていない
 */
export function PlazaTopicDivider({ isLatest }: PlazaTopicDividerProps) {
  return (
    <div role="separator" aria-label="ここから新しい話題" className="py-2">
      <div className="flex gap-3 items-center">
        <div className="flex-1 h-px bg-gradient-to-r from-transparent to-emerald-300 dark:to-emerald-700" />
        <span className="inline-flex flex-shrink-0 gap-1.5 items-center px-3 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-full border border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800">
          <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden />
          ここから新しい話題
        </span>
        <div className="flex-1 h-px bg-gradient-to-l from-transparent to-emerald-300 dark:to-emerald-700" />
      </div>
      {isLatest && (
        <p className="mt-2 text-xs text-center text-gray-500 dark:text-gray-400">
          ここより上の会話は AI たちには見えていません。話しかけると新しい話題で始まります
        </p>
      )}
    </div>
  );
}
