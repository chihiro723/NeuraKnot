import { getCookie } from "@/lib/utils/cookies";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080/api/v1";

export type PlazaMode = "casual" | "debate" | "brainstorm" | "consult";
export type FacilitatorPresence = "low" | "normal" | "high";
export type PlazaTempo = "relaxed" | "normal" | "fast";
export type SpeechLength = "short" | "natural" | "long";
export type FacilitatorPersona = "entertainer" | "radio" | "strict";
export type UserInvolvement = "watch" | "sometimes" | "often";
export type PlazaEnergy = "calm" | "normal" | "wild";

/** 広場の会話設定（GET/PUT /plaza/settings。backend-go の PlazaSettingsResponse と一致させる） */
export interface PlazaSettings {
  mode: PlazaMode;
  facilitator_presence: FacilitatorPresence;
  tempo: PlazaTempo;
  speech_length: SpeechLength;
  /** この発言数に達したら会話を自動で止める（司会の発言も数える） */
  auto_stop_turns: number;
  facilitator_persona: FacilitatorPersona;
  user_involvement: UserInvolvement;
  energy: PlazaEnergy;
  topic: string;
}

/** テーマの最大文字数（backend-go の PlazaTopicMaxLength と一致させる） */
export const PLAZA_TOPIC_MAX_LENGTH = 100;

/** 自動停止までの発言数の範囲と既定値（backend-go の PlazaAutoStop* と一致させる） */
export const PLAZA_AUTO_STOP_MIN_TURNS = 1;
export const PLAZA_AUTO_STOP_MAX_TURNS = 20;
export const PLAZA_AUTO_STOP_DEFAULT_TURNS = 5;

/** 未設定時の既定値（backend-go の DefaultPlazaSettings と一致させる） */
export const DEFAULT_PLAZA_SETTINGS: PlazaSettings = {
  mode: "casual",
  facilitator_presence: "normal",
  tempo: "normal",
  speech_length: "natural",
  auto_stop_turns: PLAZA_AUTO_STOP_DEFAULT_TURNS,
  facilitator_persona: "entertainer",
  user_involvement: "sometimes",
  energy: "normal",
  topic: "",
};

/** 広場が未作成（エージェントがいない）ときのエラー */
export class PlazaNotFoundError extends Error {}

function authHeaders(): HeadersInit {
  const token =
    getCookie("access_token") ||
    (typeof window !== "undefined" ? localStorage.getItem("access_token") : null);
  if (!token) throw new Error("認証が必要です");
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

async function parseSettings(response: Response, fallback: string): Promise<PlazaSettings> {
  if (response.status === 404) throw new PlazaNotFoundError("広場がまだありません");
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || body.error || fallback);
  }
  return response.json();
}

/**
 * 広場の会話設定を取得する
 * @throws PlazaNotFoundError 広場が未作成の場合
 */
export async function fetchPlazaSettings(): Promise<PlazaSettings> {
  const response = await fetch(`${API_BASE_URL}/plaza/settings`, { headers: authHeaders() });
  return parseSettings(response, "広場の設定を読み込めませんでした");
}

/**
 * 広場の会話設定を保存する（会話中でも次の発言から反映される）
 * @returns 保存後の設定（テーマの前後空白などはサーバーで整えられる）
 * @throws PlazaNotFoundError 広場が未作成の場合
 */
export async function savePlazaSettings(settings: PlazaSettings): Promise<PlazaSettings> {
  const response = await fetch(`${API_BASE_URL}/plaza/settings`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(settings),
  });
  return parseSettings(response, "広場の設定を保存できませんでした");
}
