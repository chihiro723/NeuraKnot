"use client";

import { useEffect, useRef, useState } from "react";
import { useIsMobile } from "@/lib/hooks/useResponsive";
import { useFlipReorder } from "@/lib/hooks/useFlipReorder";
import type { GroupMember } from "@/lib/api/group-chat";
import { PlazaPresenceItem, attendanceLabel } from "./PlazaPresenceItem";
import { useLongPressPeek } from "./hooks/useLongPressPeek";

interface PlazaPresenceBarProps {
  /** 在席順（オンライン左・オフライン右）に並んだメンバー */
  members: GroupMember[];
  speakingAgentId: string | null;
  pendingIds: ReadonlySet<string>;
  onToggle: (memberId: string) => void;
}

/**
 * 広場の在席バー
 *
 * オンラインを左に寄せて表示し、タップで在席を切り替える。
 * 司会はオンラインのメンバーからだけゲストを選ぶ。モバイルは長押しでフルネームを表示する。
 */
export function PlazaPresenceBar({
  members,
  speakingAgentId,
  pendingIds,
  onToggle,
}: PlazaPresenceBarProps) {
  const isMobile = useIsMobile();
  const barRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());
  const [lastToggled, setLastToggled] = useState<string | null>(null);
  const peek = useLongPressPeek<GroupMember>(barRef, isMobile);

  useFlipReorder(listRef, members.map((m) => `${m.id}:${m.is_online}`).join(","));

  // 切り替えたメンバーが移動先で画面外に出たら見える位置までスクロールする
  useEffect(() => {
    if (!lastToggled) return;
    itemRefs.current
      .get(lastToggled)
      ?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
  }, [lastToggled, members]);

  if (members.length === 0) return null;

  const handleClick = (member: GroupMember) => {
    if (peek.consumeClick()) return;
    setLastToggled(member.id);
    onToggle(member.id);
  };

  const renderItem = (member: GroupMember) => (
    <PlazaPresenceItem
      key={member.id}
      ref={(node) => {
        if (node) itemRefs.current.set(member.id, node);
        else itemRefs.current.delete(member.id);
      }}
      member={member}
      isSpeaking={member.ai_agent_id === speakingAgentId}
      isPeeking={peek.target?.id === member.id}
      isPending={pendingIds.has(member.id)}
      showTooltip={!isMobile}
      onClick={() => handleClick(member)}
      onPointerDown={() => peek.start(member)}
      onPointerEnd={peek.cancel}
    />
  );

  const onlineCount = members.filter((m) => m.is_online).length;

  return (
    <div ref={barRef} className="flex-shrink-0 px-4 pt-3 pb-2 md:px-6 md:pt-4">
      <div
        ref={listRef}
        className="flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={peek.dismiss}
      >
        {members.map(renderItem)}
      </div>
      <PresenceCaption peekTarget={peek.target} onlineCount={onlineCount} />
    </div>
  );
}

function PresenceCaption({
  peekTarget,
  onlineCount,
}: {
  peekTarget: GroupMember | null;
  onlineCount: number;
}) {
  if (peekTarget) {
    return (
      <div
        className="px-3 py-2 mt-2 text-sm font-medium text-center text-gray-900 break-words bg-gray-100 rounded-xl dark:bg-gray-800 dark:text-gray-100"
        role="status"
        aria-live="polite"
      >
        {peekTarget.ai_agent_name}
        <span className="block mt-0.5 text-xs font-normal text-gray-500 dark:text-gray-400">
          {attendanceLabel(peekTarget.is_online === true)} · タップで{attendanceLabel(peekTarget.is_online !== true)}に
        </span>
      </div>
    );
  }
  return (
    <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400" aria-live="polite">
      {onlineCount === 0
        ? "アイコンをタップしてオンラインにすると、司会がゲストとして呼びます"
        : `オンライン ${onlineCount}人 · 司会がこの中からゲストを選びます`}
    </p>
  );
}
