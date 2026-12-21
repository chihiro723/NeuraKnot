import type { GroupMember } from "@/lib/api/group-chat";

/**
 * 在席順に並べ替える（オンラインが左・オフラインが右、各グループ内の相対順は維持）
 *
 * backend-go の usecase/plaza/attendance.go の orderByAttendance と同じ規則。
 * 楽観的更新でサーバー応答前に同じ並びを再現するために使う。
 */
export function orderByAttendance(members: GroupMember[]): GroupMember[] {
  const sorted = [...members].sort((a, b) => a.display_order - b.display_order);
  const ordered = [
    ...sorted.filter((m) => m.is_online),
    ...sorted.filter((m) => !m.is_online),
  ];
  return ordered.map((m, index) => ({ ...m, display_order: index }));
}

/**
 * 指定メンバーの在席を反転し、在席順に並べ直す
 *
 * 相対順を保つため、反転したメンバーはオフライン/オンラインの境界へ最小限移動する。
 */
export function toggleAttendance(
  members: GroupMember[],
  memberId: string
): GroupMember[] {
  if (!members.some((m) => m.id === memberId)) return members;
  return orderByAttendance(
    members.map((m) => (m.id === memberId ? { ...m, is_online: !m.is_online } : m))
  );
}
