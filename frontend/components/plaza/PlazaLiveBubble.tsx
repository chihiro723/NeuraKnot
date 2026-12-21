"use client";

import { StreamingMessage } from "@/components/chat/StreamingMessage";
import { FacilitatorMessage, TypingDots } from "@/components/chat/FacilitatorMessage";
import type { LiveTurn } from "./hooks/plaza-conversation-reducer";

/**
 * 生成中の発言。司会は専用バブル、ゲストは通常の AI バブルで表示する
 */
export function PlazaLiveBubble({ live }: { live: LiveTurn }) {
  const { turn, content } = live;

  if (turn.role === "facilitator") {
    return (
      <div className="flex justify-start max-w-[90%] md:max-w-[75%]">
        <FacilitatorMessage content={content} isStreaming />
      </div>
    );
  }

  return (
    <div className="flex justify-start max-w-[90%] md:max-w-[75%] overflow-hidden">
      {content ? (
        <StreamingMessage
          content={content}
          tools={[]}
          avatarUrl={turn.agent_icon || undefined}
          name={turn.agent_name}
          showCursor
          agentId={turn.agent_id}
        />
      ) : (
        <GuestTyping name={turn.agent_name} icon={turn.agent_icon} />
      )}
    </div>
  );
}

function GuestTyping({ name, icon }: { name: string; icon?: string }) {
  return (
    <div className="flex items-start space-x-2 md:space-x-3">
      <div className="flex overflow-hidden flex-shrink-0 justify-center items-center w-8 h-8 bg-green-500 rounded-full md:w-10 md:h-10">
        {icon ? (
          <img src={icon} alt={name} className="object-cover w-full h-full" />
        ) : (
          <span className="text-xs font-medium text-white md:text-sm">{name.charAt(0)}</span>
        )}
      </div>
      <div className="flex flex-col space-y-1 min-w-0">
        <span className="text-xs font-medium text-gray-600 md:text-sm dark:text-gray-400">{name}</span>
        <div className="px-4 py-3 w-20 bg-white rounded-2xl rounded-tl-sm border border-gray-200 shadow-sm dark:bg-gray-800 dark:border-gray-700">
          <TypingDots />
        </div>
      </div>
    </div>
  );
}
