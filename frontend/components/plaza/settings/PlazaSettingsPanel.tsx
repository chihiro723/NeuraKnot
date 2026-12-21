"use client";

import { Check, Loader2, RotateCcw } from "lucide-react";
import { usePlazaSettings, type PlazaSettingsSaveState } from "./PlazaSettingsContext";
import {
  AtmosphereSection,
  AutoStopSection,
  FacilitatorSection,
  InvolvementSection,
  ModeSection,
  PresetSection,
  TopicSection,
} from "./PlazaSettingsSections";

/**
 * 広場の会話設定パネル（デスクトップはサイドパネル、モバイルはシートの中身）
 *
 * 変更は自動保存され、会話中でも次の発言から反映される。
 */
export function PlazaSettingsPanel() {
  const { settings, loadState, saveState, update, reset, reload } = usePlazaSettings();

  if (loadState === "loading") return <PanelSkeleton />;
  if (loadState === "unavailable") {
    return <PanelMessage text="エージェントを追加すると、広場の会話を設定できるようになります。" />;
  }
  if (loadState === "error") {
    return <PanelMessage text="設定を読み込めませんでした。" actionLabel="再読み込み" onAction={reload} />;
  }

  const sectionProps = { settings, update };
  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-shrink-0 justify-between items-center px-4 py-3 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">会話の設定</h2>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">会話中でも次の発言から反映されます</p>
        </div>
        <div className="flex gap-2 items-center">
          <SaveBadge state={saveState} />
          <button
            type="button"
            onClick={reset}
            title="既定に戻す"
            aria-label="設定を既定に戻す"
            className="p-1.5 text-gray-400 rounded-lg transition-colors hover:text-gray-700 hover:bg-gray-100 dark:hover:text-gray-200 dark:hover:bg-gray-800"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="overflow-y-auto flex-1 px-4 py-4 space-y-6">
        <PresetSection {...sectionProps} />
        <ModeSection {...sectionProps} />
        <TopicSection {...sectionProps} />
        <FacilitatorSection {...sectionProps} />
        <AtmosphereSection {...sectionProps} />
        <InvolvementSection {...sectionProps} />
        <AutoStopSection {...sectionProps} />
      </div>
    </div>
  );
}

function SaveBadge({ state }: { state: PlazaSettingsSaveState }) {
  if (state === "idle") return null;
  return (
    <span className="flex gap-1 items-center text-[11px] text-gray-500 dark:text-gray-400" role="status" aria-live="polite">
      {state === "saving" ? (
        <>
          <Loader2 className="w-3 h-3 animate-spin" aria-hidden />
          保存中
        </>
      ) : (
        <>
          <Check className="w-3 h-3 text-emerald-500" aria-hidden />
          保存しました
        </>
      )}
    </span>
  );
}

function PanelSkeleton() {
  return (
    <div className="p-4 space-y-6 animate-pulse" aria-label="読み込み中">
      {[72, 120, 40, 96, 120].map((h, i) => (
        <div key={i} className="space-y-2">
          <div className="w-24 h-3 bg-gray-200 rounded dark:bg-gray-700" />
          <div className="bg-gray-100 rounded-xl dark:bg-gray-800" style={{ height: h }} />
        </div>
      ))}
    </div>
  );
}

function PanelMessage({ text, actionLabel, onAction }: { text: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col gap-3 justify-center items-center p-6 h-full text-sm text-center text-gray-500 dark:text-gray-400">
      <p>{text}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg hover:bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-500/10"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
