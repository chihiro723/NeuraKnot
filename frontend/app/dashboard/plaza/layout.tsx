import { getAuthUser } from "@/lib/actions/auth-queries";
import { PlazaLayoutClient } from "@/components/plaza/PlazaLayoutClient";

/**
 * 広場のレイアウト
 * 他の画面と同じく、ナビの右に会話設定のサイドパネルを置く（モバイルはシートで開く）
 */
export const dynamic = "force-dynamic"; // cookies()を使用するため動的レンダリング必須

export default async function PlazaLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getAuthUser();
  return <PlazaLayoutClient profile={profile}>{children}</PlazaLayoutClient>;
}
