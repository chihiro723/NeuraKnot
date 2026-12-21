"use client";

import type { ReactNode } from "react";
import { Sparkles, Cpu, Cloud } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type SuggestionSource = "local" | "cloud";

interface SuggestedQuestionsPanelProps {
  suggestions: string[];
  isGenerating: boolean;
  /** 生成ボタンを押せない状態（生成中・応答中・履歴なしなど） */
  generateDisabled: boolean;
  /** 応答中は候補カードを選べない */
  isStreaming: boolean;
  /** 生成経路のバッジ（null なら非表示） */
  source?: SuggestionSource | null;
  /** 右端に並べる画面固有の操作（広場の「新しい話題」など） */
  actions?: ReactNode;
  onGenerate: () => void;
  onClear: () => void;
  onSelect: (question: string) => void;
}

/**
 * 入力欄の上に出す「質問候補を生成」ボタンと候補カード（1対1・広場で共通）
 */
export function SuggestedQuestionsPanel({
  suggestions,
  isGenerating,
  generateDisabled,
  isStreaming,
  source = null,
  actions,
  onGenerate,
  onClear,
  onSelect,
}: SuggestedQuestionsPanelProps) {
  return (
    <>
      <div className="flex-shrink-0 px-4 pt-2 pb-1 bg-gray-50 border-t border-gray-200 dark:bg-gray-900 dark:border-gray-700">
        <div className="flex justify-between items-center">
          <button
            onClick={onGenerate}
            disabled={generateDisabled}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg transition-all duration-200",
              generateDisabled
                ? "text-gray-400 dark:text-gray-600 cursor-not-allowed"
                : "text-green-600 dark:text-emerald-400 hover:bg-green-50 dark:hover:bg-emerald-950 hover:scale-105"
            )}
          >
            {isGenerating ? (
              <>
                <div className="w-4 h-4 rounded-full border-2 border-gray-400 animate-spin border-t-transparent" />
                <span>質問候補を生成中...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>質問候補を生成</span>
              </>
            )}
          </button>
          <div className="flex gap-2 items-center">
            {source && <SourceBadge source={source} />}
            {suggestions.length > 0 && (
              <button
                onClick={onClear}
                className="text-xs text-gray-400 transition-colors hover:text-gray-600 dark:hover:text-gray-300"
              >
                クリア
              </button>
            )}
            {actions}
          </div>
        </div>
      </div>

      {suggestions.length > 0 && (
        <div className="flex-shrink-0 px-4 pb-3 bg-gray-50 dark:bg-gray-900">
          <div className="grid grid-cols-2 gap-2">
            {suggestions.map((question, index) => (
              <button
                key={index}
                onClick={() => onSelect(question)}
                disabled={isStreaming}
                className={cn(
                  "group relative p-4 text-left text-sm rounded-2xl border-2 transition-all duration-300",
                  "bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900",
                  "border-gray-200 dark:border-gray-700",
                  "hover:border-green-400 hover:shadow-lg hover:shadow-green-100",
                  "dark:hover:border-emerald-400 dark:hover:shadow-emerald-900/20",
                  "hover:-translate-y-1 active:translate-y-0",
                  "hover:scale-[1.02] active:scale-[0.98]",
                  isStreaming && "opacity-50 cursor-not-allowed hover:transform-none"
                )}
              >
                <span className="block font-medium leading-relaxed text-gray-800 line-clamp-3 dark:text-gray-100">
                  {question}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** 生成経路の確認用バッジ（ローカル WebLLM or クラウド） */
function SourceBadge({ source }: { source: SuggestionSource }) {
  const isLocal = source === "local";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full border",
        isLocal
          ? "text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-900"
          : "text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-950/50 dark:border-blue-900"
      )}
      title={isLocal ? "この端末のローカルLLM（WebLLM）で生成・無料" : "クラウドLLM（gpt-4.1）で生成"}
    >
      {isLocal ? <Cpu className="w-3 h-3" /> : <Cloud className="w-3 h-3" />}
      {isLocal ? "ローカル生成" : "クラウド生成"}
    </span>
  );
}
