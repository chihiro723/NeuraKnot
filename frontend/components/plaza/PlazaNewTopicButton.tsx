"use client";

import { MessageSquarePlus } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface PlazaNewTopicButtonProps {
  /** 区切る発言がない（直前が区切り・ログが空）か、作成中 */
  disabled: boolean;
  onClick: () => void;
}

/**
 * 「新しい話題」ボタン。ログは残したまま、次の会話から AI たちに前の話題を見せないようにする
 */
export function PlazaNewTopicButton({ disabled, onClick }: PlazaNewTopicButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title="ここまでの会話を区切って、新しい話題で始める（ログは残ります）"
      className={cn(
        "flex gap-1.5 items-center px-3 py-1.5 text-sm rounded-lg transition-all duration-200",
        disabled
          ? "text-gray-400 cursor-not-allowed dark:text-gray-600"
          : "text-emerald-700 hover:bg-emerald-50 hover:scale-105 dark:text-emerald-300 dark:hover:bg-emerald-950"
      )}
    >
      <MessageSquarePlus className="w-4 h-4" aria-hidden />
      新しい話題
    </button>
  );
}
