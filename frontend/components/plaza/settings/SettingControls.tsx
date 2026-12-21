"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { SettingOption } from "./plaza-settings-options";

interface SettingSectionProps {
  title: string;
  icon: LucideIcon;
  /** 選択中の項目の説明など、見出しの下に出す補足 */
  hint?: string;
  children: React.ReactNode;
}

/** 設定パネルの1セクション（見出し + 中身） */
export function SettingSection({ title, icon: Icon, hint, children }: SettingSectionProps) {
  return (
    <section className="space-y-2.5">
      <h3 className="flex gap-2 items-center text-sm font-semibold text-gray-800 dark:text-gray-100">
        <Icon className="w-4 h-4 text-emerald-500" aria-hidden />
        {title}
      </h3>
      {children}
      {hint && <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </section>
  );
}

interface SegmentedControlProps<T extends string> {
  label: string;
  options: SettingOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** 少数の選択肢から1つ選ぶ横並びのスイッチ */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: SegmentedControlProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex p-1 bg-gray-100 rounded-xl dark:bg-gray-800">
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex flex-1 gap-1 justify-center items-center px-2 py-1.5 min-w-0 text-xs font-medium rounded-lg transition-all",
              selected
                ? "text-emerald-700 bg-white shadow-sm dark:text-emerald-300 dark:bg-gray-700"
                : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
            )}
          >
            {Icon && <Icon className="flex-shrink-0 w-3.5 h-3.5" aria-hidden />}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface OptionCardsProps<T extends string> {
  label: string;
  options: SettingOption<T>[];
  value: T;
  onChange: (value: T) => void;
  columns?: 2 | 3;
}

/** アイコンと説明つきのカードから1つ選ぶ */
export function OptionCards<T extends string>({ label, options, value, onChange, columns = 2 }: OptionCardsProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid gap-2", columns === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {options.map((option) => (
        <OptionCard key={option.value} option={option} selected={option.value === value} onSelect={() => onChange(option.value)} />
      ))}
    </div>
  );
}

function OptionCard<T extends string>({
  option,
  selected,
  onSelect,
}: {
  option: SettingOption<T>;
  selected: boolean;
  onSelect: () => void;
}) {
  const Icon = option.icon;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex flex-col gap-1 items-start p-2.5 text-left rounded-xl border transition-all active:scale-[0.97]",
        selected
          ? "bg-emerald-50 border-emerald-400 ring-1 ring-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500"
          : "bg-white border-gray-200 hover:border-emerald-300 dark:bg-gray-800 dark:border-gray-700 dark:hover:border-emerald-600"
      )}
    >
      <span className="flex gap-1.5 items-center text-sm font-medium text-gray-900 dark:text-gray-100">
        {Icon && (
          <Icon className={cn("w-4 h-4", selected ? "text-emerald-500" : "text-gray-400")} aria-hidden />
        )}
        {option.label}
      </span>
      {option.description && (
        <span className="text-[11px] leading-snug text-gray-500 dark:text-gray-400">{option.description}</span>
      )}
    </button>
  );
}

/** 選択中の項目の説明（セクションの補足に使う） */
export function describe<T extends string>(options: SettingOption<T>[], value: T): string | undefined {
  return options.find((o) => o.value === value)?.description;
}
