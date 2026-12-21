"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { isSameDay } from "@/lib/utils/date";
import { MessageItem } from "@/components/chat/MessageItem";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { SuggestedQuestionsPanel } from "@/components/chat/SuggestedQuestionsPanel";
import { TokenLimitModal } from "@/components/modals/TokenLimitModal";
import { checkSendLimit, type TokenLimitData } from "@/lib/billing/check-send-limit";
import type { Message, UserProfile } from "@/components/chat/ChatWindowClient";
import type { SelectedChat } from "@/lib/types";
import type { PlazaTopicBreak } from "@/lib/api/plaza";
import { usePlazaConversation } from "./hooks/usePlazaConversation";
import { usePlazaTopicBreaks } from "./hooks/usePlazaTopicBreaks";
import { usePlazaAutoScroll } from "./hooks/usePlazaAutoScroll";
import { usePlazaSuggestions } from "./hooks/usePlazaSuggestions";
import { PlazaLiveBubble } from "./PlazaLiveBubble";
import { PlazaConversationBar } from "./PlazaConversationBar";
import { PlazaTopicDivider } from "./PlazaTopicDivider";
import { PlazaNewTopicButton } from "./PlazaNewTopicButton";
import { buildPlazaTimeline } from "./plaza-timeline";

/** backend の SendPlazaMessageRequest（max=10000）と一致させる */
const MAX_CONTENT_LENGTH = 10000;

interface PlazaChatWindowProps {
  selectedChat: SelectedChat;
  initialMessages: Message[];
  /** 「新しい話題」の区切り（古い順） */
  initialTopicBreaks: PlazaTopicBreak[];
  currentUser: UserProfile | null;
  /** 発言中のゲスト（在席バーの強調用）。司会・待機中は null */
  onSpeakingAgentChange: (agentId: string | null) => void;
}

/**
 * 広場のチャット。話しかけると、司会が1発言ごとに次の話し手を決めながら停止するまで会話が続く。
 * 会話中も入力でき、送信すると今の会話を止めてその発言から仕切り直す。
 * 「新しい話題」で区切ると、ログは残したまま次の会話から AI たちに前の話題を見せない
 */
export function PlazaChatWindow({
  selectedChat,
  initialMessages,
  initialTopicBreaks,
  currentUser,
  onSpeakingAgentChange,
}: PlazaChatWindowProps) {
  const { messages, live, isRunning, send, stop } = usePlazaConversation(initialMessages);
  const topics = usePlazaTopicBreaks(initialTopicBreaks);
  const timeline = useMemo(() => buildPlazaTimeline(messages, topics.breaks), [messages, topics.breaks]);
  const { containerRef, endRef, scrollToBottom } = usePlazaAutoScroll();
  const [isClient, setIsClient] = useState(false);
  const [tokenLimit, setTokenLimit] = useState<TokenLimitData | null>(null);
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const suggestions = usePlazaSuggestions(selectedChat.id);

  useEffect(() => setIsClient(true), []);

  const speakingAgentId = live?.turn.role === "guest" ? live.turn.agent_id ?? null : null;
  useEffect(() => onSpeakingAgentChange(speakingAgentId), [speakingAgentId, onSpeakingAgentChange]);

  const handleSend = async () => {
    const content = draft.trim();
    if (!content) return;
    const limit = await checkSendLimit();
    if (limit) {
      setTokenLimit(limit);
      return;
    }
    setDraft("");
    suggestions.clear();
    send(content);
    scrollToBottom();
  };

  const handleNewTopic = async () => {
    if (isRunning) stop();
    suggestions.clear();
    if (await topics.startNewTopic()) scrollToBottom();
  };
  const lastItem = timeline.at(-1);
  const newTopicDisabled = topics.isStarting || !lastItem || lastItem.kind === "break";

  const handleSuggestionSelect = (question: string) => {
    setDraft(question);
    textareaRef.current?.focus();
  };

  return (
    <div className="flex overflow-hidden overscroll-none flex-col flex-1">
      <div
        ref={containerRef}
        role="log"
        aria-live="polite"
        className="overflow-y-auto overflow-x-hidden flex-1 px-3 pt-4 pb-0 w-full bg-gray-50 md:px-4 lg:px-6 lg:pt-6 dark:bg-gray-900 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] overscroll-contain touch-pan-y"
      >
        <div className="space-y-4 md:space-y-6">
          {timeline.map((item) =>
            item.kind === "break" ? (
              <PlazaTopicDivider key={item.topicBreak.id} isLatest={item === lastItem && !live} />
            ) : (
              <MessageItem
                key={item.message.id}
                message={item.message}
                currentUser={currentUser}
                selectedChat={selectedChat}
                isGroupChat
                isClient={isClient}
                highlightMentions={false}
                showDateSeparator={
                  item.index === 0 ||
                  !isSameDay(new Date(messages[item.index - 1].created_at), new Date(item.message.created_at))
                }
              />
            )
          )}
          {live && <PlazaLiveBubble live={live} />}
          <div ref={endRef} className="pb-4" />
        </div>
      </div>

      {isRunning && <PlazaConversationBar speaker={live?.turn ?? null} onStop={stop} />}
      <SuggestedQuestionsPanel
        suggestions={suggestions.suggestions}
        isGenerating={suggestions.isGenerating}
        generateDisabled={suggestions.isGenerating || messages.length === 0}
        isStreaming={false}
        onGenerate={suggestions.generate}
        onClear={suggestions.clear}
        onSelect={handleSuggestionSelect}
        actions={<PlazaNewTopicButton disabled={newTopicDisabled} onClick={handleNewTopic} />}
      />
      <ChatComposer
        ref={textareaRef}
        value={draft}
        onChange={setDraft}
        onSend={handleSend}
        maxLength={MAX_CONTENT_LENGTH}
      />

      {tokenLimit && (
        <TokenLimitModal
          isOpen
          onClose={() => setTokenLimit(null)}
          tier={tokenLimit.tier}
          costUsd={tokenLimit.costUsd}
          budgetLimitUsd={tokenLimit.budgetLimitUsd}
          usagePercentage={tokenLimit.usagePercentage}
          periodEnd={tokenLimit.periodEnd}
        />
      )}
    </div>
  );
}
