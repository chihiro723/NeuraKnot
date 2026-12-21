import { Suspense } from "react";
import { getPlaza, getPlazaTopicBreaks } from "@/lib/actions/plaza";
import type { PlazaTopicBreak } from "@/lib/api/plaza";
import { getGroupChatMessages } from "@/lib/actions/group-chat";
import { getProfile } from "@/lib/actions/user";
import { PlazaPageClient } from "@/components/plaza/PlazaPageClient";
import { LoadingSpinner } from "@/components/ui/feedback/LoadingSpinner";
import type { Message } from "@/components/chat/ChatWindowClient";

export const revalidate = 30;

async function PlazaPageData() {
  const [plazaResult, profileResult] = await Promise.all([
    getPlaza(),
    getProfile(),
  ]);

  const plaza =
    plazaResult.success && plazaResult.data?.plaza
      ? plazaResult.data.plaza
      : null;

  let initialMessages: Message[] = [];
  let initialTopicBreaks: PlazaTopicBreak[] = [];

  if (plaza) {
    const [messagesResult, topicBreaks] = await Promise.all([
      getGroupChatMessages(plaza.id, 50),
      getPlazaTopicBreaks(),
    ]);
    if (messagesResult.success && messagesResult.data) {
      initialMessages = (messagesResult.data.messages || []) as Message[];
    }
    initialTopicBreaks = topicBreaks;
  }

  return (
    <PlazaPageClient
      plaza={plaza}
      initialMessages={initialMessages}
      initialTopicBreaks={initialTopicBreaks}
      initialUserProfile={
        profileResult.success
          ? {
              username: profileResult.data.username,
              display_name: profileResult.data.display_name,
              avatar_url: profileResult.data.avatar_url,
            }
          : undefined
      }
    />
  );
}

export default function PlazaPage() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <Suspense
        fallback={
          <div className="flex flex-1 justify-center items-center">
            <LoadingSpinner />
          </div>
        }
      >
        <PlazaPageData />
      </Suspense>
    </div>
  );
}