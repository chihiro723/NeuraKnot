"use client";

import { Phone } from "lucide-react";
import { useVoiceCall } from "@/lib/contexts/VoiceCallContext";
import {
  isVoiceCallSupported,
  voiceCallTooltipText,
} from "@/lib/voice/can-start-voice-call";
import { cn } from "@/lib/utils/cn";

type AgentVoiceCallButtonProps = {
  agentId: string;
  agentName: string;
  avatar_url?: string;
  provider?: string;
  voice_enabled?: boolean;
  className?: string;
  iconClassName?: string;
};

export function AgentVoiceCallButton({
  agentId,
  agentName,
  avatar_url,
  provider,
  voice_enabled,
  className,
  iconClassName = "w-5 h-5",
}: AgentVoiceCallButtonProps) {
  const { isActive, agentId: activeAgentId, startCall, expand } = useVoiceCall();

  const supported = isVoiceCallSupported({ provider, voice_enabled });
  const isThisAgentInCall = isActive && activeAgentId === agentId;
  const isOtherCallActive = isActive && activeAgentId !== agentId;
  const disabled = !supported || (isActive && !isThisAgentInCall);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    if (isThisAgentInCall) {
      expand();
      return;
    }
    startCall(
      {
        name: agentName,
        avatar_url,
        type: "ai",
      },
      agentId,
    );
  };

  const tooltip = voiceCallTooltipText({
    agent: { provider, voice_enabled },
    isThisAgentInCall,
    isOtherCallActive,
  });

  return (
    <div className={cn("relative group flex-shrink-0", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleClick}
        className={cn(
          "p-2 text-gray-400 rounded-lg transition-colors",
          "disabled:opacity-40 disabled:cursor-not-allowed",
          "dark:text-gray-500 hover:text-green-500 hover:bg-gray-100 dark:hover:bg-gray-700",
          "disabled:hover:text-gray-400 disabled:hover:bg-transparent dark:disabled:hover:bg-transparent",
          isThisAgentInCall && "text-green-500 dark:text-green-400",
        )}
        aria-label={tooltip}
      >
        <Phone className={iconClassName} />
      </button>
      <div
        role="tooltip"
        className="absolute top-full right-0 z-10 px-2 py-1 mt-1 text-xs text-gray-600 whitespace-nowrap bg-gray-100 rounded-md shadow-sm opacity-0 transition-opacity duration-200 pointer-events-none dark:text-gray-300 dark:bg-gray-700 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {tooltip}
      </div>
    </div>
  );
}