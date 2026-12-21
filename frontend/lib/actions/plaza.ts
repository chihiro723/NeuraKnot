'use server'

import { cookies } from 'next/headers'
import type { GroupChat } from '@/lib/api/group-chat'
import type { PlazaTopicBreak } from '@/lib/api/plaza'

const BACKEND_GO_URL = process.env.BACKEND_GO_URL || 'http://localhost:8080'

export interface GetPlazaResult {
  plaza: GroupChat | null
}

/**
 * ユーザーの広場を取得（未作成かつエージェントがいればサーバー側で作成・メンバー同期）
 */
export async function getPlaza() {
  try {
    const cookieStore = await cookies()
    const accessToken = cookieStore.get('access_token')?.value

    if (!accessToken) {
      return { success: false as const, error: 'Unauthorized', data: { plaza: null } }
    }

    const response = await fetch(`${BACKEND_GO_URL}/api/v1/plaza`, {
      headers: {
        Cookie: `access_token=${accessToken}`,
      },
      cache: 'no-store',
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Failed to fetch plaza' }))
      return {
        success: false as const,
        error: error.message || error.error || '広場の取得に失敗しました',
        data: { plaza: null },
      }
    }

    const data: GetPlazaResult = await response.json()
    return { success: true as const, data }
  } catch (error) {
    console.error('Get plaza error:', error)
    return {
      success: false as const,
      error: '広場の取得に失敗しました',
      data: { plaza: null },
    }
  }
}
/**
 * 広場の「新しい話題」の区切り（古い順）を取得する。失敗しても区切りなしとして画面は表示する
 */
export async function getPlazaTopicBreaks(): Promise<PlazaTopicBreak[]> {
  try {
    const cookieStore = await cookies()
    const accessToken = cookieStore.get('access_token')?.value
    if (!accessToken) return []

    const response = await fetch(`${BACKEND_GO_URL}/api/v1/plaza/topic-breaks`, {
      headers: { Cookie: `access_token=${accessToken}` },
      cache: 'no-store',
    })
    if (!response.ok) return []

    const data: { topic_breaks: PlazaTopicBreak[] } = await response.json()
    return data.topic_breaks ?? []
  } catch (error) {
    console.error('Get plaza topic breaks error:', error)
    return []
  }
}
