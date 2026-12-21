import { useCallback, useState } from "react";
import { generateSuggestedQuestions } from "@/lib/api/group-chat";
import { showToast } from "@/components/ui/ToastContainer";

/** 質問候補の生成に使う直近メッセージ数（1対1チャットと同じ） */
const SUGGESTION_HISTORY_LIMIT = 10;

/**
 * 広場の質問候補（広場はグループチャットなのでグループ用 API を使う）
 *
 * @param plazaId 広場の group_chat_id
 */
export function usePlazaSuggestions(plazaId: string) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const generate = useCallback(async () => {
    setIsGenerating(true);
    try {
      const result = await generateSuggestedQuestions(plazaId, SUGGESTION_HISTORY_LIMIT);
      setSuggestions(result.suggestions);
    } catch (error) {
      console.error("質問候補の生成に失敗しました:", error);
      showToast({ message: "質問候補の生成に失敗しました", type: "error", duration: 3000 });
    } finally {
      setIsGenerating(false);
    }
  }, [plazaId]);

  const clear = useCallback(() => setSuggestions([]), []);

  return { suggestions, isGenerating, generate, clear };
}
