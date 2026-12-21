export interface SSEEvent<T = unknown> {
  event: string;
  data: T;
}

/**
 * `event: ...` / `data: ...` 形式の SSE レスポンスを最後まで読み、イベントごとに onEvent を呼ぶ
 *
 * @param response fetch のレスポンス（ok であること）
 * @param onEvent イベント受信時のコールバック
 * @throws ボディを読めない場合
 */
export async function readSSEStream(
  response: Response,
  onEvent: (event: SSEEvent) => void
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("ストリームの読み取りに失敗しました");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let currentEvent = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.trim()) {
        currentEvent = "";
        continue;
      }
      if (line.startsWith("event: ")) {
        currentEvent = line.slice(7).trim();
      } else if (line.startsWith("data: ")) {
        try {
          onEvent({ event: currentEvent, data: JSON.parse(line.slice(6)) });
        } catch (e) {
          console.error("Failed to parse SSE data:", e);
        }
      }
    }
  }
}
