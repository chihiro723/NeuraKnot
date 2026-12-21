/** OpenAI Realtime audio.output.speed（DB: speech_speed、0.25〜1.5） */
export const SPEECH_SPEED_MIN = 0.25;
export const SPEECH_SPEED_MAX = 1.5;
export const SPEECH_SPEED_STEP = 0.05;
export const SPEECH_SPEED_DEFAULT = 1;

export function clampSpeechSpeed(speed: number): number {
  if (!Number.isFinite(speed)) return SPEECH_SPEED_DEFAULT;
  return Math.min(SPEECH_SPEED_MAX, Math.max(SPEECH_SPEED_MIN, speed));
}