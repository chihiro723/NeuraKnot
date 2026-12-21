"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";
import type { GroupMember } from "@/lib/api/group-chat";

export function attendanceLabel(isOnline: boolean): string {
  return isOnline ? "オンライン" : "オフライン";
}

interface PlazaPresenceItemProps {
  member: GroupMember;
  isSpeaking: boolean;
  isPeeking: boolean;
  isPending: boolean;
  showTooltip: boolean;
  onClick: () => void;
  onPointerDown: () => void;
  onPointerEnd: () => void;
}

/**
 * 在席バーの1人分。左下のドットで在席状態を示し、タップで切り替える
 */
export const PlazaPresenceItem = forwardRef<HTMLButtonElement, PlazaPresenceItemProps>(
  function PlazaPresenceItem(
    { member, isSpeaking, isPeeking, isPending, showTooltip, onClick, onPointerDown, onPointerEnd },
    ref
  ) {
    const name = member.ai_agent_name;
    const isOnline = member.is_online === true;
    const status = attendanceLabel(isOnline);
    const nextStatus = attendanceLabel(!isOnline);

    return (
      <button
        ref={ref}
        type="button"
        data-flip-id={member.id}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={onPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        disabled={isPending}
        aria-pressed={isOnline}
        aria-label={`${name}（${status}）。タップで${nextStatus}にする`}
        className={cn(
          "group relative flex flex-shrink-0 flex-col items-center gap-1.5 w-16 rounded-lg select-none touch-manipulation transition-transform",
          "active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-wait",
          isPeeking && "scale-105"
        )}
      >
        {showTooltip && (
          <span
            className="hidden md:block pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 px-2.5 py-1 max-w-[min(16rem,70vw)] text-xs font-medium text-center text-white break-words bg-gray-900 rounded-lg shadow-lg opacity-0 transition-opacity -translate-x-1/2 group-hover:opacity-100 group-focus-visible:opacity-100"
            role="tooltip"
          >
            {name}
            <span className="block font-normal text-gray-300">
              {status} · クリックで{nextStatus}に
            </span>
          </span>
        )}

        <div
          className={cn(
            "relative rounded-full p-0.5 transition-[box-shadow,opacity,filter] duration-300",
            isSpeaking
              ? "ring-2 ring-emerald-500 ring-offset-2 ring-offset-gray-50 dark:ring-offset-gray-900 animate-pulse"
              : isPeeking
                ? "ring-2 ring-gray-400 dark:ring-gray-500"
                : "ring-1 ring-gray-200/80 dark:ring-gray-700",
            !isOnline && "opacity-60 grayscale-[40%]"
          )}
        >
          <Avatar member={member} />
          <span
            className={cn(
              "absolute bottom-0 left-0 w-3.5 h-3.5 rounded-full ring-2 ring-gray-50 dark:ring-gray-900 transition-colors duration-300",
              isOnline ? "bg-emerald-500" : "bg-gray-400 dark:bg-gray-500"
            )}
            aria-hidden
          />
        </div>
        <span
          className={cn(
            "w-full text-xs font-medium text-center truncate transition-colors",
            isOnline ? "text-gray-800 dark:text-gray-100" : "text-gray-400 dark:text-gray-500"
          )}
        >
          {name}
        </span>
      </button>
    );
  }
);

function Avatar({ member }: { member: GroupMember }) {
  if (member.ai_agent_icon) {
    return <img src={member.ai_agent_icon} alt="" className="object-cover w-12 h-12 rounded-full" />;
  }
  return (
    <div className="flex justify-center items-center w-12 h-12 text-sm font-bold text-white bg-gradient-to-br from-emerald-500 to-cyan-600 rounded-full">
      {member.ai_agent_name.charAt(0)}
    </div>
  );
}
