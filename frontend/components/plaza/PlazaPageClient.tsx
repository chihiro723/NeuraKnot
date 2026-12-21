"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { PlazaPresenceBar } from "./PlazaPresenceBar";
import { PlazaChatWindow } from "./PlazaChatWindow";
import { usePlazaAttendance } from "./hooks/usePlazaAttendance";
import { PlazaSettingsButton, PlazaSettingsSheet } from "./settings/PlazaSettingsSheet";
import { useIsMobile } from "@/lib/hooks/useResponsive";
import type { GroupChat } from "@/lib/api/group-chat";
import type { Message, UserProfile } from "@/components/chat/ChatWindowClient";
import type { SelectedChat } from "@/lib/types";
import type { PlazaTopicBreak } from "@/lib/api/plaza";

interface PlazaPageClientProps {
  plaza: GroupChat | null;
  initialMessages: Message[];
  /** 「新しい話題」の区切り（古い順） */
  initialTopicBreaks: PlazaTopicBreak[];
  initialUserProfile?: UserProfile;
}

export function PlazaPageClient({
  plaza,
  initialMessages,
  initialTopicBreaks,
  initialUserProfile,
}: PlazaPageClientProps) {
  if (!plaza || !plaza.members?.length) return <EmptyPlaza />;

  return (
    <PlazaContent
      key={plaza.id}
      plaza={plaza}
      initialMessages={initialMessages}
      initialTopicBreaks={initialTopicBreaks}
      initialUserProfile={initialUserProfile}
    />
  );
}

function PlazaContent({
  plaza,
  initialMessages,
  initialTopicBreaks,
  initialUserProfile,
}: PlazaPageClientProps & { plaza: GroupChat }) {
  const { members, pendingIds, toggle } = usePlazaAttendance(plaza.members ?? []);
  const [speakingAgentId, setSpeakingAgentId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isMobile = useIsMobile();

  const selectedChat: SelectedChat = useMemo(
    () => ({
      id: plaza.id,
      name: plaza.name,
      avatar_url: plaza.icon_url,
      type: "group",
      status: "online",
      description: plaza.description,
      member_count: plaza.members?.length ?? 0,
    }),
    [plaza]
  );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {isMobile && (
        <div className="flex flex-shrink-0 justify-end px-4 pt-3">
          <PlazaSettingsButton onClick={() => setSettingsOpen(true)} />
        </div>
      )}
      <PlazaPresenceBar
        members={members}
        speakingAgentId={speakingAgentId}
        pendingIds={pendingIds}
        onToggle={toggle}
      />
      <PlazaChatWindow
        selectedChat={selectedChat}
        initialMessages={initialMessages}
        initialTopicBreaks={initialTopicBreaks}
        currentUser={initialUserProfile ?? null}
        onSpeakingAgentChange={setSpeakingAgentId}
      />
      {isMobile && <PlazaSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

function EmptyPlaza() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex flex-col flex-1 justify-center items-center px-6 text-center">
        <p className="text-gray-600 dark:text-gray-300">
          広場に呼び出すエージェントがまだいません。
        </p>
        <Link
          href="/dashboard/add/ai"
          className="inline-flex gap-2 items-center mt-6 px-5 py-2.5 text-sm font-medium text-white rounded-xl bg-emerald-600 hover:bg-emerald-700 transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          エージェントを追加
        </Link>
      </div>
    </div>
  );
}
