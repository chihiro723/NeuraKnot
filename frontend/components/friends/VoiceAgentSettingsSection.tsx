"use client";

import { REALTIME_VOICE_OPTIONS } from "@/lib/voice/realtime-voices";
import { GREEN_RANGE_SLIDER_CLASS } from "@/lib/ui/green-range-slider";
import {
  VOICE_MAX_RESPONSE_TOKENS_DEFAULT,
  VOICE_MAX_RESPONSE_TOKENS_MAX,
  VOICE_MAX_RESPONSE_TOKENS_MIN,
} from "@/lib/voice/voice-max-response-tokens";
import {
  SPEECH_SPEED_DEFAULT,
  SPEECH_SPEED_MAX,
  SPEECH_SPEED_MIN,
  SPEECH_SPEED_STEP,
} from "@/lib/voice/speech-speed";
import type { UpdateAgentInput } from "@/lib/types/ai-agent";

type VoiceFormFields = Pick<
  UpdateAgentInput,
  | "voice_enabled"
  | "realtime_voice"
  | "speech_speed"
  | "voice_max_response_tokens"
  | "voice_instructions"
>;

type Props = {
  formData: VoiceFormFields;
  onChange: (patch: Partial<VoiceFormFields>) => void;
  /** webllm のとき音声は利用不可 */
  isWebLLM: boolean;
};

const voiceFieldClass =
  "w-full px-3 py-2 text-sm rounded-lg border border-gray-300 bg-white text-gray-900 placeholder-gray-400 dark:bg-gray-900 dark:border-gray-700 dark:text-white dark:placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500";

export function VoiceAgentSettingsSection({
  formData,
  onChange,
  isWebLLM,
}: Props) {
  if (isWebLLM) {
    return (
      <p className="text-sm text-amber-700 dark:text-amber-300">
        ブラウザローカル（WebLLM）エージェントは OpenAI Realtime
        音声通話に対応していません。クラウド LLM（OpenAI / Anthropic / Google
        等）のエージェントでは、チャット用の provider に関係なく音声は OpenAI
        で処理されます。
      </p>
    );
  }

  const speechSpeed = formData.speech_speed ?? SPEECH_SPEED_DEFAULT;

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        テキストチャットの LLM が何であっても、音声通話は OpenAI Realtime
        を使用します。人格・創造性（Temperature）は LLM 設定を、そのまま音声の
        instructions に反映します。
      </p>

      <label className="flex gap-2 items-center text-sm font-medium text-gray-900 dark:text-white">
        <input
          type="checkbox"
          checked={formData.voice_enabled ?? true}
          onChange={(e) => onChange({ voice_enabled: e.target.checked })}
          className="rounded border-gray-300 dark:border-gray-600"
        />
        音声通話を有効にする
      </label>

      <div>
        <label className="block mb-1 text-sm font-medium text-gray-900 dark:text-white">
          音声（OpenAI）
        </label>
        <select
          value={formData.realtime_voice ?? "marin"}
          onChange={(e) => onChange({ realtime_voice: e.target.value })}
          className={voiceFieldClass}
        >
          {REALTIME_VOICE_OPTIONS.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <label className="text-sm font-medium text-gray-900 dark:text-white">
            話す速度
          </label>
          <span className="font-mono text-sm font-semibold text-green-600 dark:text-green-400">
            {speechSpeed.toFixed(2)}×
          </span>
        </div>
        <input
          type="range"
          min={SPEECH_SPEED_MIN}
          max={SPEECH_SPEED_MAX}
          step={SPEECH_SPEED_STEP}
          value={speechSpeed}
          onChange={(e) =>
            onChange({ speech_speed: parseFloat(e.target.value) })
          }
          className={GREEN_RANGE_SLIDER_CLASS}
        />
        <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
          <span>遅い ({SPEECH_SPEED_MIN})</span>
          <span>標準 ({SPEECH_SPEED_DEFAULT.toFixed(2)})</span>
          <span>速い ({SPEECH_SPEED_MAX})</span>
        </div>
      </div>

      <div>
        <label className="block mb-1 text-sm font-medium text-gray-900 dark:text-white">
          音声応答の最大トークン
        </label>
        <input
          type="number"
          min={VOICE_MAX_RESPONSE_TOKENS_MIN}
          max={VOICE_MAX_RESPONSE_TOKENS_MAX}
          value={formData.voice_max_response_tokens ?? VOICE_MAX_RESPONSE_TOKENS_DEFAULT}
          onChange={(e) =>
            onChange({
              voice_max_response_tokens: parseInt(e.target.value, 10),
            })
          }
          className={voiceFieldClass}
        />
      </div>

      <div>
        <label className="block mb-1 text-sm font-medium text-gray-900 dark:text-white">
          音声通話専用の追加指示
        </label>
        <textarea
          rows={4}
          value={formData.voice_instructions ?? ""}
          onChange={(e) =>
            onChange({
              voice_instructions: e.target.value || undefined,
            })
          }
          className={voiceFieldClass}
          placeholder="例: 敬語は使わずタメ口。AI・アシスタント等のメタ発言はしない"
        />
      </div>
    </div>
  );
}
