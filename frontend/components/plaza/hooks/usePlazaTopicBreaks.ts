import { useCallback, useState } from "react";
import { startPlazaTopic, type PlazaTopicBreak } from "@/lib/api/plaza";
import { showToast } from "@/components/ui/ToastContainer";

/**
 * 広場の「新しい話題」の区切りを管理する
 *
 * @param initialBreaks SSR で取得した区切り（古い順）
 * @returns 区切り一覧・作成中フラグと、区切りを入れる関数（成功したら true）
 */
export function usePlazaTopicBreaks(initialBreaks: PlazaTopicBreak[]) {
  const [breaks, setBreaks] = useState(initialBreaks);
  const [isStarting, setIsStarting] = useState(false);

  const startNewTopic = useCallback(async (): Promise<boolean> => {
    setIsStarting(true);
    try {
      const created = await startPlazaTopic();
      setBreaks((prev) => (prev.some((b) => b.id === created.id) ? prev : [...prev, created]));
      return true;
    } catch (error) {
      console.error("Plaza new topic error:", error);
      showToast({ message: "新しい話題を始められませんでした", type: "error" });
      return false;
    } finally {
      setIsStarting(false);
    }
  }, []);

  return { breaks, isStarting, startNewTopic };
}
