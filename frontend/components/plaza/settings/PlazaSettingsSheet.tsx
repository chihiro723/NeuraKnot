"use client";

import { useEffect } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { usePlazaSettings } from "./PlazaSettingsContext";
import { PlazaSettingsPanel } from "./PlazaSettingsPanel";
import { MODE_OPTIONS, PERSONA_OPTIONS } from "./plaza-settings-options";

/** モバイルで設定シートを開くボタン（いまのモードと司会キャラを表示） */
export function PlazaSettingsButton({ onClick }: { onClick: () => void }) {
  const { settings, loadState } = usePlazaSettings();
  if (loadState !== "ready") return null;
  const mode = MODE_OPTIONS.find((o) => o.value === settings.mode)?.label;
  const persona = PERSONA_OPTIONS.find((o) => o.value === settings.facilitator_persona)?.label;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-shrink-0 gap-1.5 items-center px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-full border border-emerald-200 active:scale-95 dark:text-emerald-300 dark:bg-emerald-500/10 dark:border-emerald-800"
      aria-label="広場の会話設定を開く"
    >
      <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden />
      <span className="truncate">
        {mode} · {persona}
      </span>
    </button>
  );
}

/** モバイル用の設定シート（下から開く） */
export function PlazaSettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="広場の会話設定">
      <button type="button" className="absolute inset-0 bg-black/40" onClick={onClose} aria-label="閉じる" />
      <div className="relative flex flex-col h-[85vh] bg-white rounded-t-2xl shadow-2xl dark:bg-gray-900">
        <div className="flex flex-shrink-0 justify-center pt-2">
          <span className="w-10 h-1 bg-gray-300 rounded-full dark:bg-gray-600" aria-hidden />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="absolute top-2 right-3 p-1.5 text-gray-400 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
          aria-label="設定を閉じる"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="overflow-hidden flex-1">
          <PlazaSettingsPanel />
        </div>
      </div>
    </div>
  );
}
