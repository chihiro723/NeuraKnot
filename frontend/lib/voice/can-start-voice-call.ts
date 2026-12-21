/** 一覧・チャットヘッダー等で音声通話ボタンの表示可否を揃える */

export type VoiceCallTargetAgent = {
  provider?: string;
  voice_enabled?: boolean;
};

export function isVoiceCallSupported(agent: VoiceCallTargetAgent): boolean {
  if (agent.provider === "webllm") return false;
  if (agent.voice_enabled === false) return false;
  return true;
}

export function voiceCallTooltipText(options: {
  agent: VoiceCallTargetAgent;
  isThisAgentInCall: boolean;
  isOtherCallActive: boolean;
}): string {
  const { agent, isThisAgentInCall, isOtherCallActive } = options;
  if (agent.provider === "webllm") {
    return "ブラウザローカルモデルは音声通話に対応していません";
  }
  if (agent.voice_enabled === false) {
    return "このエージェントでは音声通話が無効です";
  }
  if (isThisAgentInCall) return "通話画面を開く";
  if (isOtherCallActive) return "別の通話中";
  return "音声通話";
}