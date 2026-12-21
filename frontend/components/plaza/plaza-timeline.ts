import type { Message } from "@/components/chat/ChatWindowClient";
import type { PlazaTopicBreak } from "@/lib/api/plaza";

/** 広場のログの1行（発言 or 「ここから新しい話題」の区切り線） */
export type PlazaTimelineItem =
  | { kind: "message"; message: Message; index: number }
  | { kind: "break"; topicBreak: PlazaTopicBreak };

/**
 * 発言と区切りを時刻順に並べる
 *
 * 区切りは「区切り以降の最初の発言」の直前に置き、間に発言のない区切りが続いたら最新の1本だけ残す。
 *
 * @param messages 古い順の発言
 * @param breaks 古い順の区切り
 */
export function buildPlazaTimeline(messages: Message[], breaks: PlazaTopicBreak[]): PlazaTimelineItem[] {
  const items: PlazaTimelineItem[] = [];
  const pushBreak = (topicBreak: PlazaTopicBreak) => {
    if (items.at(-1)?.kind === "break") items.pop();
    items.push({ kind: "break", topicBreak });
  };

  let next = 0;
  messages.forEach((message, index) => {
    const sentAt = Date.parse(message.created_at);
    while (next < breaks.length && Date.parse(breaks[next].created_at) <= sentAt) {
      pushBreak(breaks[next++]);
    }
    items.push({ kind: "message", message, index });
  });
  while (next < breaks.length) pushBreak(breaks[next++]);
  return items;
}
