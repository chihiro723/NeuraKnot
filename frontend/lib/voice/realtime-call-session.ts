import {
  clampSpeechSpeed,
  SPEECH_SPEED_DEFAULT,
} from "@/lib/voice/speech-speed";

export type RealtimeCallVoiceConfig = {
  agentName: string;
  realtimeVoice: string;
  speechSpeed?: number;
};

function buildInitialGreetingInstructions(agentName: string): string {
  const name = agentName.trim() || "相手";
  return [
    `あなたは「${name}」本人として、今電話に出た直後です。`,
    "相手の声はまだ届いていませんが、それは相手の沈黙を待つ理由にはなりません。",
    "今すぐあなたから先に声を出し、2文以内でその人物らしい自然な挨拶を口語で話し始けてください。",
    "沈黙のまま待たないでください。",
    "AI・アシスタント・ボット・お手伝い・エージェントなどの言葉は使わないでください。",
    "Markdown・箇条書き・絵文字は使わないでください。",
  ].join(" ");
}

const REALTIME_SESSION_READY_EVENTS = new Set([
  "session.started",
  "session.created",
]);

/**
 * session.started 後に音声出力設定を同期し、初回挨拶を 1 回だけ開始する。
 * Go が session JSON に載せた値の不足や取りこぼしを、初回音声の前に補正する。
 */
export function attachRealtimeCallSession(
  dataChannel: RTCDataChannel,
  config: RealtimeCallVoiceConfig,
): () => void {
  let greetingSent = false;
  let sessionReady = false;

  const tryBeginCall = () => {
    if (greetingSent || !sessionReady || dataChannel.readyState !== "open") {
      return;
    }
    greetingSent = true;

    const voice = config.realtimeVoice.trim() || "marin";
    const speed = clampSpeechSpeed(config.speechSpeed ?? SPEECH_SPEED_DEFAULT);

    dataChannel.send(
      JSON.stringify({
        type: "session.update",
        session: {
          type: "realtime",
          audio: {
            output: {
              voice,
              speed,
            },
          },
        },
      }),
    );

    dataChannel.send(
      JSON.stringify({
        type: "response.create",
        response: {
          input: [],
          output_modalities: ["audio"],
          instructions: buildInitialGreetingInstructions(config.agentName),
        },
      }),
    );
  };

  const onOpen = () => tryBeginCall();
  dataChannel.addEventListener("open", onOpen);
  if (dataChannel.readyState === "open") {
    tryBeginCall();
  }

  const onMessage = (event: MessageEvent) => {
    try {
      const payload = JSON.parse(String(event.data)) as { type?: string };
      if (payload.type && REALTIME_SESSION_READY_EVENTS.has(payload.type)) {
        sessionReady = true;
        tryBeginCall();
      }
    } catch {
      // ignore non-JSON
    }
  };

  dataChannel.addEventListener("message", onMessage);

  return () => {
    dataChannel.removeEventListener("message", onMessage);
    dataChannel.removeEventListener("open", onOpen);
  };
}