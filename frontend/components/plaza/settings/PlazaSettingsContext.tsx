"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_PLAZA_SETTINGS,
  PlazaNotFoundError,
  fetchPlazaSettings,
  savePlazaSettings,
  type PlazaSettings,
} from "@/lib/api/plaza-settings";
import { showToast } from "@/components/ui/ToastContainer";

/** 操作が落ち着いてから保存するまでの待ち時間（連続タップやテーマ入力で何度も保存しない） */
const SAVE_DEBOUNCE_MS = 600;
/** 「保存しました」表示を出しておく時間 */
const SAVED_BADGE_MS = 2000;

export type PlazaSettingsLoadState = "loading" | "ready" | "unavailable" | "error";
export type PlazaSettingsSaveState = "idle" | "saving" | "saved";

interface PlazaSettingsContextValue {
  settings: PlazaSettings;
  loadState: PlazaSettingsLoadState;
  saveState: PlazaSettingsSaveState;
  /** 一部の項目を変更する（自動保存） */
  update: (patch: Partial<PlazaSettings>) => void;
  /** すべて既定値に戻す */
  reset: () => void;
  /** 広場が作られた後などに読み直す */
  reload: () => void;
}

const PlazaSettingsContext = createContext<PlazaSettingsContextValue | null>(null);

/**
 * 広場の会話設定を、デスクトップのサイドパネルとモバイルのシートで共有する
 *
 * 変更は即座に画面へ反映し（楽観的更新）、操作が落ち着いたらまとめて保存する。
 * 保存に失敗したら最後に保存できた値へ戻す。
 */
export function PlazaSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<PlazaSettings>(DEFAULT_PLAZA_SETTINGS);
  const [loadState, setLoadState] = useState<PlazaSettingsLoadState>("loading");
  const [saveState, setSaveState] = useState<PlazaSettingsSaveState>("idle");
  const persisted = useRef<PlazaSettings>(DEFAULT_PLAZA_SETTINGS);
  const latest = useRef<PlazaSettings>(DEFAULT_PLAZA_SETTINGS);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const badgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(() => {
    setLoadState("loading");
    fetchPlazaSettings()
      .then((loaded) => {
        persisted.current = loaded;
        latest.current = loaded;
        setSettings(loaded);
        setLoadState("ready");
      })
      .catch((e) => setLoadState(e instanceof PlazaNotFoundError ? "unavailable" : "error"));
  }, []);

  useEffect(() => {
    reload();
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (badgeTimer.current) clearTimeout(badgeTimer.current);
    };
  }, [reload]);

  const flush = useCallback(async () => {
    const target = latest.current;
    setSaveState("saving");
    try {
      const saved = await savePlazaSettings(target);
      persisted.current = saved;
      // 保存中にさらに変更されていたら、そちらを優先して上書きしない
      if (latest.current === target) {
        latest.current = saved;
        setSettings(saved);
      }
      setSaveState("saved");
      if (badgeTimer.current) clearTimeout(badgeTimer.current);
      badgeTimer.current = setTimeout(() => setSaveState("idle"), SAVED_BADGE_MS);
    } catch (e) {
      latest.current = persisted.current;
      setSettings(persisted.current);
      setSaveState("idle");
      showToast({ message: e instanceof Error ? e.message : "広場の設定を保存できませんでした", type: "error" });
    }
  }, []);

  const apply = useCallback(
    (next: PlazaSettings) => {
      latest.current = next;
      setSettings(next);
      setSaveState("saving");
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(flush, SAVE_DEBOUNCE_MS);
    },
    [flush]
  );

  const update = useCallback(
    (patch: Partial<PlazaSettings>) => apply({ ...latest.current, ...patch }),
    [apply]
  );
  const reset = useCallback(() => apply(DEFAULT_PLAZA_SETTINGS), [apply]);

  const value = useMemo(
    () => ({ settings, loadState, saveState, update, reset, reload }),
    [settings, loadState, saveState, update, reset, reload]
  );

  return <PlazaSettingsContext.Provider value={value}>{children}</PlazaSettingsContext.Provider>;
}

/** 広場の会話設定（PlazaSettingsProvider の内側で使う） */
export function usePlazaSettings(): PlazaSettingsContextValue {
  const ctx = useContext(PlazaSettingsContext);
  if (!ctx) throw new Error("usePlazaSettings must be used within PlazaSettingsProvider");
  return ctx;
}
