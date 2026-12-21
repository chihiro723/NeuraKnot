package plaza

import (
	"strings"

	"backend-go/internal/domain/groupchat"
	"backend-go/internal/infrastructure/external"

	"github.com/google/uuid"
)

// TurnRole は発言者の役割
type TurnRole string

const (
	TurnRoleFacilitator TurnRole = "facilitator"
	TurnRoleGuest       TurnRole = "guest"
)

// FacilitatorCue は司会が必ず表に出る場面
type FacilitatorCue string

const (
	// CueOpening はユーザーの発言を受け止めて場を温め、ゲストに振る
	CueOpening FacilitatorCue = "opening"
	// CueCheckIn はゲスト同士のやりとりが続いたところで割って入り、場を回し直す
	CueCheckIn FacilitatorCue = "check_in"
	// CueClosing は自動停止の直前に、会話をまとめて番組のように締める
	CueClosing FacilitatorCue = "closing"
)

// Turn は会話の1発言分
type Turn struct {
	Key    string
	Role   TurnRole
	Member *groupchat.GroupMember // ゲストのみ
	// Intent は司会がこの話し手に期待する役回り（進行メモ。発言そのものには出さない）
	Intent string
	// Cue は司会が必ず仕切る場面（司会のみ。空なら判断 LLM が司会を選んだ通常の発言）
	Cue FacilitatorCue
	// Invite はオンラインのゲストがいないときの司会の案内
	Invite bool
}

// AgentName は表示名（司会は固定名）
func (t Turn) AgentName() string {
	if t.Member != nil {
		return t.Member.AIAgentName
	}
	return groupchat.FacilitatorDisplayName
}

func facilitatorTurn(intent string) Turn {
	return Turn{Role: TurnRoleFacilitator, Intent: strings.TrimSpace(intent)}
}

func guestTurn(m *groupchat.GroupMember, intent string) Turn {
	return Turn{Role: TurnRoleGuest, Member: m, Intent: strings.TrimSpace(intent)}
}

// onlineMembers は出席中のメンバーだけを表示順で返す
func onlineMembers(members []*groupchat.GroupMember) []*groupchat.GroupMember {
	online := make([]*groupchat.GroupMember, 0, len(members))
	for _, m := range members {
		if m.IsOnline {
			online = append(online, m)
		}
	}
	return online
}

// speakerIDOf はメッセージの話し手 ID（ユーザーは空、司会は facilitatorSpeakerID）
func speakerIDOf(m *groupchat.GroupMessage) string {
	switch {
	case m.IsFacilitatorMessage():
		return facilitatorSpeakerID
	case m.IsUserMessage():
		return ""
	default:
		return m.SenderID.String()
	}
}

// turnCandidates は直前の話し手を除いた候補（同じ人が2回続けて話すのは不自然なため）
func turnCandidates(online []*groupchat.GroupMember, lastSpeakerID string) (guests []*groupchat.GroupMember, facilitator bool) {
	for _, m := range online {
		if m.AIAgentID.String() != lastSpeakerID {
			guests = append(guests, m)
		}
	}
	return guests, lastSpeakerID != facilitatorSpeakerID
}

// dutyState は司会の出番を決めるための会話の状況
type dutyState struct {
	lastSpeakerID string
	guestStreak   int // 司会もユーザーも挟まずにゲストが続けて話した回数
	checkInAfter  int // 司会が割って入るまでに続いてよいゲスト発言の回数（出しゃばり度で変わる）
	turnsLeft     int // この発言の後、自動停止までに残る発言数
}

// facilitatorDuty は司会が必ず仕切る場面ならそのターンを返す。
//   - ユーザーが話した直後は司会が受け止めて振る
//   - 自動停止の最後の発言は司会が締める（直前が司会なら二度続けず、ゲストの発言で終える）
//   - ゲストだけの発言が続いたら司会が割って入る。ただし次が締めなら、締めと続かないよう割って入らない
func facilitatorDuty(s dutyState) (Turn, bool) {
	switch {
	case s.lastSpeakerID == "":
		return Turn{Role: TurnRoleFacilitator, Cue: CueOpening}, true
	case s.turnsLeft <= 0:
		if s.lastSpeakerID == facilitatorSpeakerID {
			return Turn{}, false
		}
		return Turn{Role: TurnRoleFacilitator, Cue: CueClosing}, true
	case s.guestStreak >= s.checkInAfter && s.turnsLeft != 1:
		return Turn{Role: TurnRoleFacilitator, Cue: CueCheckIn}, true
	}
	return Turn{}, false
}

// soleCandidate は候補が1人しかいなければそのターンを返す（司会の判断を呼ばずに済ませる）
func soleCandidate(online []*groupchat.GroupMember, lastSpeakerID string) (Turn, bool) {
	guests, facilitator := turnCandidates(online, lastSpeakerID)
	switch {
	case len(guests) == 0 && facilitator:
		return facilitatorTurn(""), true
	case len(guests) == 1 && !facilitator:
		return guestTurn(guests[0], ""), true
	}
	return Turn{}, false
}

// resolveTurn は司会の判断を候補と照合してターンにする。
// LLM の出力は信用せず、オフライン・直前と同じ話し手・不正 ID は必ずフォールバックに回す。
func resolveTurn(
	decision *external.PlazaNextTurn,
	online []*groupchat.GroupMember,
	lastSpeakerID string,
	lastSpokenAt map[uuid.UUID]int,
) Turn {
	guests, facilitator := turnCandidates(online, lastSpeakerID)
	if decision != nil {
		if decision.NextSpeaker == facilitatorSpeakerID && facilitator {
			return facilitatorTurn(decision.Intent)
		}
		for _, m := range guests {
			if m.AIAgentID.String() == decision.NextSpeaker {
				return guestTurn(m, decision.Intent)
			}
		}
	}
	return fallbackTurn(guests, lastSpokenAt)
}

// fallbackTurn は一番長く話していないゲストを選ぶ（判断に失敗しても会話を止めない）
func fallbackTurn(guests []*groupchat.GroupMember, lastSpokenAt map[uuid.UUID]int) Turn {
	if len(guests) == 0 {
		return facilitatorTurn("")
	}
	pick := guests[0]
	for _, m := range guests[1:] {
		if spokenAt(lastSpokenAt, m) < spokenAt(lastSpokenAt, pick) {
			pick = m
		}
	}
	return guestTurn(pick, "")
}

// spokenAt は最後に話した位置（一度も話していなければ -1 で最優先）
func spokenAt(lastSpokenAt map[uuid.UUID]int, m *groupchat.GroupMember) int {
	if i, ok := lastSpokenAt[m.AIAgentID]; ok {
		return i
	}
	return -1
}
