import { exchangeVoiceCallWebRTC } from "@/lib/api/voice-call";
import {
  attachRealtimeCallSession,
  type RealtimeCallVoiceConfig,
} from "@/lib/voice/realtime-call-session";

export type OpenAIRealtimeCallHandle = {
  peerConnection: RTCPeerConnection;
  localStream: MediaStream;
  remoteAudio: HTMLAudioElement;
  disconnect: () => void;
  setMuted: (muted: boolean) => void;
};

type Teardown = () => void;

export type ConnectOpenAIRealtimeOptions = {
  agentId: string;
  voice: RealtimeCallVoiceConfig;
  onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
};

/** ICE candidate 収集完了まで待つ（未完成 SDP を送ると OpenAI が invalid_offer になる） */
function waitForIceGatheringComplete(
  pc: RTCPeerConnection,
  timeoutMs = 5000,
): Promise<void> {
  if (pc.iceGatheringState === "complete") {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = () => {
      pc.removeEventListener("icegatheringstatechange", onChange);
      clearTimeout(timer);
      resolve();
    };
    const onChange = () => {
      if (pc.iceGatheringState === "complete") {
        done();
      }
    };
    pc.addEventListener("icegatheringstatechange", onChange);
    const timer = setTimeout(done, timeoutMs);
  });
}

/**
 * OpenAI Realtime（WebRTC）へ接続する。
 * テキストチャットの provider に関係なく、音声パイプは OpenAI 固定。
 */
export async function connectOpenAIRealtimeVoiceCall(
  options: ConnectOpenAIRealtimeOptions,
): Promise<OpenAIRealtimeCallHandle> {
  const pc = new RTCPeerConnection();

  const remoteAudio = document.createElement("audio");
  remoteAudio.autoplay = true;
  remoteAudio.setAttribute("playsinline", "true");

  pc.ontrack = (event) => {
    const [stream] = event.streams;
    if (stream) {
      remoteAudio.srcObject = stream;
      void remoteAudio.play().catch(() => {
        /* ブラウザの autoplay 制限時はユーザー操作後に再生される */
      });
    }
  };

  if (options.onConnectionStateChange) {
    pc.onconnectionstatechange = () => {
      options.onConnectionStateChange?.(pc.connectionState);
    };
  }

  const localStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  for (const track of localStream.getAudioTracks()) {
    track.enabled = true;
    pc.addTrack(track, localStream);
  }

  const dataChannel = pc.createDataChannel("oai-events");
  let detachInitialResponse: Teardown = attachRealtimeCallSession(
    dataChannel,
    options.voice,
  );

  const offer = await pc.createOffer({ offerToReceiveAudio: true });
  await pc.setLocalDescription(offer);
  await waitForIceGatheringComplete(pc);

  const localSDP = pc.localDescription?.sdp?.trim();
  if (!localSDP || !localSDP.startsWith("v=0")) {
    throw new Error("SDP オファーの生成に失敗しました");
  }

  const answerSdp = await exchangeVoiceCallWebRTC(options.agentId, localSDP);
  await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });

  const disconnect = () => {
    detachInitialResponse();
    detachInitialResponse = () => {};
    for (const track of localStream.getTracks()) {
      track.stop();
    }
    pc.getSenders().forEach((sender) => {
      try {
        sender.track?.stop();
      } catch {
        /* ignore */
      }
    });
    pc.close();
    remoteAudio.srcObject = null;
    remoteAudio.remove();
  };

  const setMuted = (muted: boolean) => {
    for (const track of localStream.getAudioTracks()) {
      track.enabled = !muted;
    }
  };

  return { peerConnection: pc, localStream, remoteAudio, disconnect, setMuted };
}