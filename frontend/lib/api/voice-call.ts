const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080/api/v1";

function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

/**
 * ブラウザの SDP オファーを Go API 経由で OpenAI Realtime に中継し、アンサー SDP を返す
 */
export async function exchangeVoiceCallWebRTC(
  agentId: string,
  sdpOffer: string,
): Promise<string> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("認証が必要です。再度ログインしてください。");
  }

  const response = await fetch(
    `${API_BASE_URL}/ai-agents/${agentId}/voice-call/webrtc`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/sdp",
      },
      body: sdpOffer,
    },
  );

  const bodyText = await response.text();
  if (!response.ok) {
    let message = bodyText;
    try {
      const json = JSON.parse(bodyText) as { error?: string; message?: string };
      message = json.error || json.message || bodyText;
    } catch {
      // plain text / sdp error body
    }
    throw new Error(message || `音声通話の接続に失敗しました (${response.status})`);
  }

  return bodyText;
}