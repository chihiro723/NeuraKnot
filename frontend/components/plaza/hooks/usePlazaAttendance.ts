import { useCallback, useRef, useState } from "react";
import { togglePlazaAttendance } from "@/lib/api/plaza";
import { orderByAttendance, toggleAttendance } from "@/lib/plaza/attendance";
import { showToast } from "@/components/ui/ToastContainer";
import type { GroupMember } from "@/lib/api/group-chat";

/**
 * 広場メンバーの在席を楽観的更新で切り替える
 *
 * タップ直後に並び替えまで反映し、失敗時はそのメンバーだけ元に戻す。
 * 複数の切り替えが同時に進行中のときは、古い応答で新しい楽観状態を上書きしないよう
 * 最後のリクエストが終わった時点のサーバー応答だけを正とする。
 *
 * @param initialMembers SSR で取得したメンバー
 */
export function usePlazaAttendance(initialMembers: GroupMember[]) {
  const [members, setMembers] = useState(() => orderByAttendance(initialMembers));
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const inFlight = useRef(0);

  const setPending = (memberId: string, pending: boolean) =>
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (pending) next.add(memberId);
      else next.delete(memberId);
      return next;
    });

  const toggle = useCallback(async (memberId: string) => {
    setMembers((prev) => toggleAttendance(prev, memberId));
    setPending(memberId, true);
    inFlight.current += 1;
    try {
      const latest = await togglePlazaAttendance(memberId);
      if (inFlight.current === 1) setMembers(orderByAttendance(latest));
    } catch (error) {
      console.error("Plaza attendance toggle failed:", error);
      setMembers((prev) => toggleAttendance(prev, memberId));
      showToast({ message: "在席を切り替えられませんでした", type: "error" });
    } finally {
      inFlight.current -= 1;
      setPending(memberId, false);
    }
  }, []);

  return { members, pendingIds, toggle };
}
