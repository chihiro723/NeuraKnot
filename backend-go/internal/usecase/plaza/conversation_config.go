package plaza

import (
	"time"

	"backend-go/internal/domain/groupchat"
)

// 広場の会話（ユーザー発言をきっかけに、停止されるまで続く雑談）の設定値
const (
	// FacilitatorProvider / FacilitatorModel は司会の発話に使う LLM（llm_pricing に単価登録済みのもの）
	FacilitatorProvider    = "openai"
	FacilitatorModel       = "gpt-4.1"
	FacilitatorTemperature = 0.9
	// FacilitatorMaxTokens は論点整理や話題転換でも言い切れる上限（普段の合いの手は自然と短くなる）
	FacilitatorMaxTokens = 800

	// DefaultGuestMaxTokens はエージェントに上限設定が無いときのゲスト発言の上限。
	// 設定があればエージェント本来の上限をそのまま使い、発言を無理に短くしない
	DefaultGuestMaxTokens = 2000

	// HistoryLimit は会話開始時に読み込む過去ログの件数
	HistoryLimit = 20
	// maxConversationContext は LLM に渡す直近の発言数（会話が長く続いてもプロンプトを一定に保つ）
	maxConversationContext = 30

	// maxConsecutiveFailures は発言生成が連続で失敗したら会話を止める回数
	maxConsecutiveFailures = 3

	// facilitatorSpeakerID は司会自身を話し手に選ぶときの ID（Python の FACILITATOR_ID と一致させる）
	facilitatorSpeakerID = "facilitator"

	// directorFallbackProvider / directorFallbackModel は判断の token_usage にモデル名が無いときのコスト記録用
	// （Python の DIRECTOR_* と一致させる）
	directorFallbackProvider = "openai"
	directorFallbackModel    = "gpt-4.1-mini"
)

// EndReason はサーバー側で会話を終えた理由（conversation_end で通知）。
// ユーザーの停止は接続切断なので通知しない
type EndReason string

const (
	EndReasonNoGuests        EndReason = "no_guests"
	EndReasonTokenLimit      EndReason = "token_limit"
	EndReasonAutoStop        EndReason = "auto_stop" // ユーザーが設定した発言数に達した
	EndReasonTooManyFailures EndReason = "too_many_failures"
	EndReasonError           EndReason = "error"
	endReasonCancelled       EndReason = "cancelled"
)

// ユーザー設定 → 会話の挙動への対応表

// facilitatorCheckInAfter はゲストの発言が何回続いたら司会が必ず割って入るか
// （判断 LLM 任せだと司会が出てこなくなるため、仕切りの頻度はコードで保証する）
var facilitatorCheckInAfter = map[groupchat.FacilitatorPresence]int{
	groupchat.PresenceLow:    5,
	groupchat.PresenceNormal: 3,
	groupchat.PresenceHigh:   2,
}

// turnIntervals は発言と発言の間（前の発言を読む時間）
var turnIntervals = map[groupchat.PlazaTempo]time.Duration{
	groupchat.TempoRelaxed: 3 * time.Second,
	groupchat.TempoNormal:  1200 * time.Millisecond,
	groupchat.TempoFast:    400 * time.Millisecond,
}

// energyTemperatureDelta は盛り上がり度に応じた temperature の増減
var energyTemperatureDelta = map[groupchat.PlazaEnergy]float64{
	groupchat.EnergyCalm:   -0.2,
	groupchat.EnergyNormal: 0,
	groupchat.EnergyWild:   0.2,
}

// maxSharedTemperature は全プロバイダーで有効な temperature の上限（Anthropic は 1.0 まで）
const maxSharedTemperature = 1.0

func checkInAfter(p groupchat.FacilitatorPresence) int {
	if n, ok := facilitatorCheckInAfter[p]; ok {
		return n
	}
	return facilitatorCheckInAfter[groupchat.PresenceNormal]
}

func turnInterval(t groupchat.PlazaTempo) time.Duration {
	if d, ok := turnIntervals[t]; ok {
		return d
	}
	return turnIntervals[groupchat.TempoNormal]
}

// temperatureFor は基準値に盛り上がり度を足す。上げるときは全プロバイダーで有効な範囲までにとどめ、
// エージェント自身が元から高く設定している値は下げない
func temperatureFor(base float64, e groupchat.PlazaEnergy) float64 {
	t := base + energyTemperatureDelta[e]
	upper := maxSharedTemperature
	if base > upper {
		upper = base
	}
	if t < 0 {
		return 0
	}
	if t > upper {
		return upper
	}
	return t
}
