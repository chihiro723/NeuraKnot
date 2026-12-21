"use client";

import { Mic, Square } from "lucide-react";
import type { ConversationTurn } from "@/lib/api/plaza";

interface PlazaConversationBarProps {
  /** いま話している人（次の話し手を決めている間は null） */
  speaker: ConversationTurn | null;
  onStop: () => void;
}

/**
 * 会話中に入力欄の上へ出すバー。誰が話しているかと停止ボタンを表示する
 */
export function PlazaConversationBar({ speaker, onStop }: PlazaConversationBarProps) {
  return (
    <div
      className="flex flex-shrink-0 gap-3 justify-between items-center px-4 py-2 bg-gray-50 border-t border-gray-200 dark:bg-gray-900 dark:border-gray-700"
      role="status"
      aria-live="polite"
    >
      <div className="flex gap-2 items-center min-w-0 text-sm text-gray-600 dark:text-gray-300">
        <span className="relative flex flex-shrink-0 w-2 h-2" aria-hidden>
          <span className="absolute inline-flex w-full h-full bg-emerald-400 rounded-full opacity-75 animate-ping" />
          <span className="relative inline-flex w-2 h-2 bg-emerald-500 rounded-full" />
        </span>
        {speaker ? <SpeakerLabel speaker={speaker} /> : <span className="truncate">司会が次の話し手を考えています…</span>}
      </div>
      <button
        type="button"
        onClick={onStop}
        className="flex flex-shrink-0 gap-1.5 items-center px-3 py-1.5 text-sm font-medium text-gray-700 bg-white rounded-xl border border-gray-300 shadow-sm transition-colors hover:bg-gray-100 dark:text-gray-200 dark:bg-gray-800 dark:border-gray-600 dark:hover:bg-gray-700"
        aria-label="会話を止める"
      >
        <Square className="w-3.5 h-3.5 fill-current" />
        停止
      </button>
    </div>
  );
}

function SpeakerLabel({ speaker }: { speaker: ConversationTurn }) {
  return (
    <span className="flex gap-1.5 items-center min-w-0">
      {speaker.role === "facilitator" ? (
        <span className="flex flex-shrink-0 justify-center items-center w-5 h-5 text-white bg-gradient-to-br from-amber-400 to-orange-500 rounded-full">
          <Mic className="w-3 h-3" aria-hidden />
        </span>
      ) : speaker.agent_icon ? (
        <img src={speaker.agent_icon} alt="" className="object-cover flex-shrink-0 w-5 h-5 rounded-full" />
      ) : (
        <span className="flex flex-shrink-0 justify-center items-center w-5 h-5 text-[10px] font-bold text-white bg-gradient-to-br from-emerald-500 to-cyan-600 rounded-full">
          {speaker.agent_name.charAt(0)}
        </span>
      )}
      <span className="truncate">
        <span className="font-medium text-gray-800 dark:text-gray-100">{speaker.agent_name}</span>
        が話しています
      </span>
    </span>
  );
}
