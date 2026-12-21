"use client";

import { DashboardSidebar } from "@/components/layout/DashboardSidebar";
import { useIsMobile } from "@/lib/hooks/useResponsive";
import type { Profile } from "@/lib/types";
import { PlazaSettingsProvider } from "./settings/PlazaSettingsContext";
import { PlazaSettingsPanel } from "./settings/PlazaSettingsPanel";

interface PlazaLayoutClientProps {
  profile: Profile;
  children: React.ReactNode;
}

/**
 * 広場の2カラムレイアウト
 *
 * デスクトップ: 他の画面と同じサイドパネル枠に会話設定を出し、右に広場本体
 * モバイル: 広場本体だけを出し、設定は本体のボタンからシートで開く
 * （広場は一覧→詳細の画面遷移がないため、SidebarLayout のモバイル切り替えは使わない）
 */
export function PlazaLayoutClient({ profile, children }: PlazaLayoutClientProps) {
  const isMobile = useIsMobile();

  return (
    <PlazaSettingsProvider>
      {isMobile ? (
        <div className="flex overflow-hidden flex-col flex-1">{children}</div>
      ) : (
        <div className="flex overflow-hidden flex-1">
          <DashboardSidebar title="広場" profile={profile}>
            <PlazaSettingsPanel />
          </DashboardSidebar>
          <div className="flex overflow-hidden flex-col flex-1 min-w-0">{children}</div>
        </div>
      )}
    </PlazaSettingsProvider>
  );
}
