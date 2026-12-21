/**
 * ナビゲーション関連の定数定義
 */

import { MessageCircle, Users, UserPlus, PlugZap, Settings } from 'lucide-react'
import { PlazaIcon } from '@/components/icons/PlazaIcon'

export type TabType = 'chats' | 'plaza' | 'friends' | 'add-friends' | 'services' | 'settings'

export interface NavigationTab {
  id: TabType
  icon: React.ComponentType<{ className?: string }>
  label: string
  /** モバイル下タブなど幅が狭いときの短い表示名 */
  mobileLabel?: string
  path: string
}

export const NAVIGATION_TABS: NavigationTab[] = [
  { id: 'chats', icon: MessageCircle, label: 'トーク', path: '/dashboard/chats' },
  { id: 'plaza', icon: PlazaIcon, label: '広場', path: '/dashboard/plaza' },
  { id: 'friends', icon: Users, label: '一覧管理', path: '/dashboard/roster' },
  { id: 'add-friends', icon: UserPlus, label: '新規追加', path: '/dashboard/add' },
  {
    id: 'services',
    icon: PlugZap,
    label: '外部サービス',
    mobileLabel: 'サービス',
    path: '/dashboard/services',
  },
  { id: 'settings', icon: Settings, label: '設定', path: '/dashboard/settings' }
]