import { authFetch } from "@/lib/utils/auth-fetch";

/** TokenLimitModal に渡す上限到達情報 */
export interface TokenLimitData {
  tier: string;
  costUsd: number;
  budgetLimitUsd: number;
  usagePercentage: number;
  periodEnd: string;
}

/**
 * 送信前にトークン上限を確認する
 *
 * @returns 上限到達時はモーダル表示用データ、送信可能なら null。
 *          確認 API 自体の失敗では送信を妨げない（既存の 1対1 / グループチャットと同じ方針）
 */
export async function checkSendLimit(): Promise<TokenLimitData | null> {
  try {
    const response = await authFetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL}/billing/check-limit`
    );
    if (!response.ok) return null;

    const limit = await response.json();
    if (limit.can_send) return null;
    return {
      tier: limit.current_tier,
      costUsd: limit.cost_usd,
      budgetLimitUsd: limit.budget_limit_usd,
      usagePercentage: limit.usage_percentage,
      periodEnd: limit.period_end,
    };
  } catch (error) {
    console.error("Error checking token limit:", error);
    return null;
  }
}
