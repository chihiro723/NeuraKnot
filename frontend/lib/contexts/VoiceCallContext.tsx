"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  VoiceCallControls,
  VoiceCallPeer,
  VoiceCallPhase,
} from "@/lib/voice/voice-call.types";
import { DEFAULT_VOICE_CALL_CONTROLS } from "@/lib/voice/voice-call.types";
import { getAgent } from "@/lib/actions/ai-agent";
import {
  connectOpenAIRealtimeVoiceCall,
  type OpenAIRealtimeCallHandle,
} from "@/lib/voice/openai-realtime-webrtc";

type VoiceCallContextValue = {
  phase: VoiceCallPhase;
  elapsedSec: number;
  controls: VoiceCallControls;
  peer: VoiceCallPeer | null;
  agentId: string | null;
  callError: string | null;
  isActive: boolean;
  isMinimized: boolean;
  isExpanded: boolean;
  startCall: (peer: VoiceCallPeer, agentId: string) => void;
  endCall: () => void;
  minimize: () => void;
  expand: () => void;
  toggleMute: () => void;
  clearCallError: () => void;
};

const VoiceCallContext = createContext<VoiceCallContextValue | undefined>(
  undefined,
);

export function useVoiceCall() {
  const ctx = useContext(VoiceCallContext);
  if (!ctx) {
    throw new Error("useVoiceCall must be used within VoiceCallProvider");
  }
  return ctx;
}

export function VoiceCallProvider({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<VoiceCallPhase>("idle");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [peer, setPeer] = useState<VoiceCallPeer | null>(null);
  const [agentId, setAgentId] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [controls, setControls] = useState<VoiceCallControls>(
    DEFAULT_VOICE_CALL_CONTROLS,
  );

  const callHandleRef = useRef<OpenAIRealtimeCallHandle | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const connectGenRef = useRef(0);

  const stopTick = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }, []);

  const startTick = useCallback(() => {
    stopTick();
    setElapsedSec(0);
    tickRef.current = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
  }, [stopTick]);

  const teardownRealtime = useCallback(() => {
    if (callHandleRef.current) {
      try {
        callHandleRef.current.disconnect();
      } catch {
        /* ignore */
      }
      callHandleRef.current = null;
    }
  }, []);

  const goIdle = useCallback(() => {
    connectGenRef.current += 1;
    stopTick();
    teardownRealtime();
    setPhase("idle");
    setElapsedSec(0);
    setPeer(null);
    setAgentId(null);
    setIsMinimized(false);
    setControls(DEFAULT_VOICE_CALL_CONTROLS);
  }, [stopTick, teardownRealtime]);

  const endCall = useCallback(() => {
    if (phase === "idle") return;
    goIdle();
  }, [phase, goIdle]);

  const startCall = useCallback(
    (nextPeer: VoiceCallPeer, nextAgentId: string) => {
      if (phase !== "idle") return;

      const generation = ++connectGenRef.current;
      setCallError(null);
      setPeer(nextPeer);
      setAgentId(nextAgentId);
      setIsMinimized(false);
      setControls(DEFAULT_VOICE_CALL_CONTROLS);
      setElapsedSec(0);
      setPhase("connecting");

      (async () => {
        try {
          const agentResult = await getAgent(nextAgentId);
          if (generation !== connectGenRef.current) return;
          if (!agentResult.success) {
            setCallError(agentResult.error ?? "エージェント設定の取得に失敗しました");
            goIdle();
            return;
          }

          const agent = agentResult.data;
          const handle = await connectOpenAIRealtimeVoiceCall({
            agentId: nextAgentId,
            voice: {
              agentName: nextPeer.name,
              realtimeVoice: agent.realtime_voice,
              speechSpeed: agent.speech_speed,
            },
            onConnectionStateChange: (state) => {
              if (generation !== connectGenRef.current) return;
              if (state === "failed" || state === "disconnected") {
                setCallError("音声接続が切れました");
                goIdle();
              }
            },
          });

          if (generation !== connectGenRef.current) {
            handle.disconnect();
            return;
          }

          callHandleRef.current = handle;
          document.body.appendChild(handle.remoteAudio);
          setPhase("connected");
          startTick();
        } catch (err) {
          if (generation !== connectGenRef.current) return;
          const message =
            err instanceof Error ? err.message : "音声通話の開始に失敗しました";
          setCallError(message);
          goIdle();
        }
      })();
    },
    [phase, goIdle, startTick],
  );

  const minimize = useCallback(() => {
    if (phase === "idle") return;
    setIsMinimized(true);
  }, [phase]);

  const expand = useCallback(() => {
    if (phase === "idle") return;
    setIsMinimized(false);
  }, [phase]);

  const toggleMute = useCallback(() => {
    setControls((c) => {
      const nextMuted = !c.isMuted;
      callHandleRef.current?.setMuted(nextMuted);
      return { ...c, isMuted: nextMuted };
    });
  }, []);

  const clearCallError = useCallback(() => setCallError(null), []);

  useEffect(() => {
    return () => {
      connectGenRef.current += 1;
      stopTick();
      teardownRealtime();
    };
  }, [stopTick, teardownRealtime]);

  const isActive = phase !== "idle";
  const isExpanded = isActive && !isMinimized;

  return (
    <VoiceCallContext.Provider
      value={{
        phase,
        elapsedSec,
        controls,
        peer,
        agentId,
        callError,
        isActive,
        isMinimized,
        isExpanded,
        startCall,
        endCall,
        minimize,
        expand,
        toggleMute,
        clearCallError,
      }}
    >
      {children}
    </VoiceCallContext.Provider>
  );
}