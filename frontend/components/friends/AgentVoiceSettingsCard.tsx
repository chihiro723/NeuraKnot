"use client";

import { getRealtimeVoiceLabel } from "@/lib/voice/realtime-voices";
import { SPEECH_SPEED_DEFAULT } from "@/lib/voice/speech-speed";
import { VOICE_MAX_RESPONSE_TOKENS_DEFAULT } from "@/lib/voice/voice-max-response-tokens";
import type { AIAgent } from "@/lib/types/ai-agent";

type Props = {
  agent: AIAgent;
};

export function AgentVoiceSettingsCard({ agent }: Props) {
  const unsupported = agent.provider === "webllm";
  const enabled = agent.voice_enabled !== false;

  return (
    <div className="p-6 space-y-4 bg-white rounded-2xl border shadow-lg border-gray-200/50 dark:bg-gray-800 dark:border-gray-700/50">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
        音声通話
      </h3>

      {unsupported ? (
        <p className="text-sm text-amber-700 dark:text-amber-300">
          ブラウザローカル（WebLLM）のため音声通話には対応していません。
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-gray-50 rounded-xl dark:bg-gray-900/50">
              <p className="mb-1 text-xs text-gray-500 dark:text-gray-400">
                状態
              </p>
              <p className="font-medium text-gray-900 dark:text-white">
                {enabled ? "有効" : "無効"}
              </p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl dark:bg-gray-900/50">
              <p className="mb-1 text-xs text-gray-500 dark:text-gray-400">
                音声（OpenAI）
              </p>
              <p className="font-medium text-gray-900 dark:text-white">
                {getRealtimeVoiceLabel(agent.realtime_voice)}
              </p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl dark:bg-gray-900/50">
              <p className="mb-1 text-xs text-gray-500 dark:text-gray-400">
                話す速度
              </p>
              <p className="font-medium text-gray-900 dark:text-white">
                {(agent.speech_speed ?? SPEECH_SPEED_DEFAULT).toFixed(2)}×
              </p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl dark:bg-gray-900/50">
              <p className="mb-1 text-xs text-gray-500 dark:text-gray-400">
                音声応答の最大トークン
              </p>
              <p className="font-medium text-gray-900 dark:text-white">
                {(
                  agent.voice_max_response_tokens ??
                  VOICE_MAX_RESPONSE_TOKENS_DEFAULT
                ).toLocaleString()}
              </p>
            </div>
          </div>
          {agent.voice_instructions?.trim() ? (
            <div className="p-4 bg-gray-50 rounded-xl dark:bg-gray-900/50">
              <p className="mb-1 text-xs text-gray-500 dark:text-gray-400">
                音声通話専用の追加指示
              </p>
              <p className="text-sm leading-relaxed text-gray-700 whitespace-pre-wrap dark:text-gray-300">
                {agent.voice_instructions.trim()}
              </p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}