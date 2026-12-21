/** OpenAI Realtime 音声（チャットの LLM provider とは独立） */
export const REALTIME_VOICE_OPTIONS = [
  { id: "marin", label: "Marin（推奨）" },
  { id: "cedar", label: "Cedar" },
  { id: "alloy", label: "Alloy" },
  { id: "ash", label: "Ash" },
  { id: "ballad", label: "Ballad" },
  { id: "coral", label: "Coral" },
  { id: "echo", label: "Echo" },
  { id: "sage", label: "Sage" },
  { id: "shimmer", label: "Shimmer" },
  { id: "verse", label: "Verse" },
] as const;

export function getRealtimeVoiceLabel(voiceId: string): string {
  const id = voiceId.trim() || "marin";
  return REALTIME_VOICE_OPTIONS.find((v) => v.id === id)?.label ?? id;
}