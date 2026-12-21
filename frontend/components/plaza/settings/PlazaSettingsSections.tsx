"use client";

import {
  Dices,
  MessagesSquare,
  Mic,
  Palette,
  Hourglass,
  Tag,
  UserRound,
  Wand2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  PLAZA_AUTO_STOP_MAX_TURNS,
  PLAZA_AUTO_STOP_MIN_TURNS,
  PLAZA_TOPIC_MAX_LENGTH,
  type PlazaSettings,
} from "@/lib/api/plaza-settings";
import {
  ENERGY_OPTIONS,
  INVOLVEMENT_OPTIONS,
  LENGTH_OPTIONS,
  MODE_OPTIONS,
  PERSONA_OPTIONS,
  PLAZA_PRESETS,
  PRESENCE_OPTIONS,
  TEMPO_OPTIONS,
  isPresetActive,
  pickTopicIdea,
} from "./plaza-settings-options";
import { OptionCards, SegmentedControl, SettingSection, describe } from "./SettingControls";

export interface SectionProps {
  settings: PlazaSettings;
  update: (patch: Partial<PlazaSettings>) => void;
}

/** ワンタップで雰囲気をまるごと切り替えるプリセット */
export function PresetSection({ settings, update }: SectionProps) {
  return (
    <SettingSection title="おまかせプリセット" icon={Wand2} hint="タップすると下の設定がまとめて切り替わります">
      <div className="flex overflow-x-auto gap-2 pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {PLAZA_PRESETS.map((preset) => {
          const active = isPresetActive(preset, settings);
          const Icon = preset.icon;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => update(preset.patch)}
              aria-pressed={active}
              className={cn(
                "flex flex-col flex-shrink-0 gap-1.5 justify-between items-start p-2.5 w-[104px] h-[72px] text-left text-white rounded-xl bg-gradient-to-br shadow-sm transition-all active:scale-95",
                preset.gradient,
                active ? "ring-2 ring-offset-2 ring-emerald-500 dark:ring-offset-gray-900" : "opacity-85 hover:opacity-100"
              )}
            >
              <Icon className="w-4 h-4" aria-hidden />
              <span className="text-xs font-semibold leading-tight">{preset.label}</span>
            </button>
          );
        })}
      </div>
    </SettingSection>
  );
}

export function ModeSection({ settings, update }: SectionProps) {
  return (
    <SettingSection title="会話モード" icon={MessagesSquare}>
      <OptionCards label="会話モード" options={MODE_OPTIONS} value={settings.mode} onChange={(mode) => update({ mode })} />
    </SettingSection>
  );
}

/** テーマ（自由入力 + サイコロでお題） */
export function TopicSection({ settings, update }: SectionProps) {
  return (
    <SettingSection title="テーマ" icon={Tag} hint="脱線しすぎたら司会がテーマに戻します。空なら自由に話します">
      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={settings.topic}
            maxLength={PLAZA_TOPIC_MAX_LENGTH}
            onChange={(e) => update({ topic: e.target.value })}
            placeholder="例: 冬休みの過ごし方"
            aria-label="会話のテーマ"
            className="py-2 pr-8 pl-3 w-full text-sm text-gray-900 bg-white rounded-xl border border-gray-200 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 focus:outline-none dark:text-gray-100 dark:bg-gray-800 dark:border-gray-700"
          />
          {settings.topic && (
            <button
              type="button"
              onClick={() => update({ topic: "" })}
              aria-label="テーマを消す"
              className="absolute right-2 top-1/2 p-0.5 text-gray-400 rounded-full -translate-y-1/2 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => update({ topic: pickTopicIdea(settings.topic) })}
          aria-label="お題をランダムに決める"
          title="お題をランダムに決める"
          className="flex flex-shrink-0 justify-center items-center w-10 text-emerald-600 bg-emerald-50 rounded-xl border border-emerald-200 transition-transform hover:rotate-12 active:scale-90 dark:text-emerald-300 dark:bg-emerald-500/10 dark:border-emerald-700"
        >
          <Dices className="w-5 h-5" />
        </button>
      </div>
    </SettingSection>
  );
}

export function FacilitatorSection({ settings, update }: SectionProps) {
  return (
    <SettingSection title="司会" icon={Mic} hint={describe(PRESENCE_OPTIONS, settings.facilitator_presence)}>
      <OptionCards
        label="司会のキャラ"
        options={PERSONA_OPTIONS}
        value={settings.facilitator_persona}
        onChange={(facilitator_persona) => update({ facilitator_persona })}
        columns={3}
      />
      <LabeledRow label="出しゃばり度">
        <SegmentedControl
          label="司会の出しゃばり度"
          options={PRESENCE_OPTIONS}
          value={settings.facilitator_presence}
          onChange={(facilitator_presence) => update({ facilitator_presence })}
        />
      </LabeledRow>
    </SettingSection>
  );
}

export function AtmosphereSection({ settings, update }: SectionProps) {
  return (
    <SettingSection title="会話の雰囲気" icon={Palette}>
      <LabeledRow label="テンポ">
        <SegmentedControl label="テンポ" options={TEMPO_OPTIONS} value={settings.tempo} onChange={(tempo) => update({ tempo })} />
      </LabeledRow>
      <LabeledRow label="発言の長さ">
        <SegmentedControl
          label="発言の長さ"
          options={LENGTH_OPTIONS}
          value={settings.speech_length}
          onChange={(speech_length) => update({ speech_length })}
        />
      </LabeledRow>
      <LabeledRow label="盛り上がり">
        <SegmentedControl label="盛り上がり" options={ENERGY_OPTIONS} value={settings.energy} onChange={(energy) => update({ energy })} />
      </LabeledRow>
    </SettingSection>
  );
}

export function InvolvementSection({ settings, update }: SectionProps) {
  return (
    <SettingSection title="あなたの参加" icon={UserRound} hint={describe(INVOLVEMENT_OPTIONS, settings.user_involvement)}>
      <SegmentedControl
        label="あなたへの振り頻度"
        options={INVOLVEMENT_OPTIONS}
        value={settings.user_involvement}
        onChange={(user_involvement) => update({ user_involvement })}
      />
    </SettingSection>
  );
}

export function AutoStopSection({ settings, update }: SectionProps) {
  const turns = settings.auto_stop_turns;
  const fill = ((turns - PLAZA_AUTO_STOP_MIN_TURNS) / (PLAZA_AUTO_STOP_MAX_TURNS - PLAZA_AUTO_STOP_MIN_TURNS)) * 100;
  return (
    <SettingSection title="自動停止" icon={Hourglass} hint="司会の発言も1回として数えます。停止ボタンでいつでも止められます">
      <div className="space-y-2">
        <div className="flex justify-between items-baseline">
          <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">この発言数で止める</span>
          <span className="text-sm font-semibold text-gray-900 tabular-nums dark:text-gray-100">
            <span className="text-lg text-emerald-600 dark:text-emerald-400">{turns}</span> 発言
          </span>
        </div>
        <input
          type="range"
          min={PLAZA_AUTO_STOP_MIN_TURNS}
          max={PLAZA_AUTO_STOP_MAX_TURNS}
          step={1}
          value={turns}
          onChange={(e) => update({ auto_stop_turns: Number(e.target.value) })}
          aria-label="自動停止までの発言数"
          aria-valuetext={`${turns}発言`}
          className="w-full h-2 rounded-full appearance-none cursor-pointer accent-emerald-500 [--plaza-slider-track:rgb(229_231_235)] dark:[--plaza-slider-track:rgb(55_65_81)]"
          style={{
            background: `linear-gradient(to right, rgb(16 185 129) ${fill}%, var(--plaza-slider-track) ${fill}%)`,
          }}
        />
        <div className="flex justify-between text-[10px] text-gray-400 tabular-nums">
          <span>{PLAZA_AUTO_STOP_MIN_TURNS}</span>
          <span>{PLAZA_AUTO_STOP_MAX_TURNS}</span>
        </div>
      </div>
    </SettingSection>
  );
}

function LabeledRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">{label}</span>
      {children}
    </div>
  );
}
