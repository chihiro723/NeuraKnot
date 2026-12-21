package plaza

import (
	"context"
	"time"

	"backend-go/internal/domain/ai"
	"backend-go/internal/domain/groupchat"
	"backend-go/internal/infrastructure/external"
	groupchatusecase "backend-go/internal/usecase/groupchat"

	"github.com/google/uuid"
)

// conversationRun は1回の会話（ユーザー発言から停止まで）の実行中の状態
type conversationRun struct {
	ctx         context.Context
	events      chan<- StreamEvent
	plaza       *groupchat.GroupChat
	userMessage *groupchat.GroupMessage
	userName    string
	history     []*groupchat.GroupMessage // 今回の発言より前（古い順）
	agents      map[uuid.UUID]*ai.Agent   // ユーザーの全エージェント（ゲスト設定の参照用）
	produced    []*groupchat.GroupMessage // この会話で生成した発言
	// settings は最新の会話設定（ターンごとに読み直し、会話中の変更を次の発言から反映する）
	settings groupchat.PlazaSettings
}

func (r *conversationRun) emit(event string, data interface{}) {
	emitEvent(r.ctx, r.events, event, data)
}

// emitEvent はクライアント切断後に送信側がブロックし続けないよう ctx と競合させて送る
func emitEvent(ctx context.Context, events chan<- StreamEvent, event string, data interface{}) {
	select {
	case events <- StreamEvent{Event: event, Data: data}:
	case <-ctx.Done():
	}
}

// deltaEmitter は発言の本文差分を turn_chunk として送る関数を返す
func (r *conversationRun) deltaEmitter(turn Turn) func(string) {
	return func(delta string) {
		r.emit("turn_chunk", map[string]interface{}{"key": turn.Key, "content": delta})
	}
}

// recent は 履歴 → 今回の発言 → この会話の発言 の時系列のうち、LLM に渡す直近分
func (r *conversationRun) recent() []*groupchat.GroupMessage {
	all := make([]*groupchat.GroupMessage, 0, len(r.history)+1+len(r.produced))
	all = append(all, r.history...)
	all = append(all, r.userMessage)
	all = append(all, r.produced...)
	if len(all) > maxConversationContext {
		all = all[len(all)-maxConversationContext:]
	}
	return all
}

func (r *conversationRun) lastMessage() *groupchat.GroupMessage {
	if n := len(r.produced); n > 0 {
		return r.produced[n-1]
	}
	return r.userMessage
}

// lastSpeakerID は直前の話し手（ユーザーなら空）
func (r *conversationRun) lastSpeakerID() string {
	return speakerIDOf(r.lastMessage())
}

// guestStreak は直近で司会もユーザーも挟まずにゲストが続けて話した回数
func (r *conversationRun) guestStreak() int {
	streak := 0
	for i := len(r.produced) - 1; i >= 0 && r.produced[i].SenderType == groupchat.SenderTypeAI; i-- {
		streak++
	}
	return streak
}

// quietGuests はこの会話（今回のユーザー発言以降）でまだ話していないオンラインのゲスト
func (r *conversationRun) quietGuests(online []*groupchat.GroupMember) []*groupchat.GroupMember {
	spoken := make(map[uuid.UUID]bool, len(r.produced))
	for _, m := range r.produced {
		if m.SenderType == groupchat.SenderTypeAI {
			spoken[m.SenderID] = true
		}
	}
	quiet := make([]*groupchat.GroupMember, 0, len(online))
	for _, m := range online {
		if !spoken[m.AIAgentID] {
			quiet = append(quiet, m)
		}
	}
	return quiet
}

// previousSpeaker は直前の話し手の表示名
func (r *conversationRun) previousSpeaker() string {
	if m := r.lastMessage(); !m.IsUserMessage() {
		return m.SenderName
	}
	return r.userName
}

// lastSpokenAt はエージェントごとに直近の会話内で最後に話した位置（フォールバックの公平性用）
func (r *conversationRun) lastSpokenAt() map[uuid.UUID]int {
	spoken := make(map[uuid.UUID]int)
	for i, m := range r.recent() {
		if m.SenderType == groupchat.SenderTypeAI {
			spoken[m.SenderID] = i
		}
	}
	return spoken
}

// guestConversation はゲスト視点の会話履歴（自分の過去発言だけ assistant）
func (r *conversationRun) guestConversation(agentID uuid.UUID) []external.ConversationMessage {
	recent := r.recent()
	out := make([]external.ConversationMessage, 0, len(recent))
	for _, m := range recent {
		out = append(out, groupchatusecase.ToGroupConversationMessage(m, agentID))
	}
	return out
}

// facilitatorConversation は司会視点の会話履歴（司会の過去発言だけ assistant）
func (r *conversationRun) facilitatorConversation() []external.ConversationMessage {
	recent := r.recent()
	out := make([]external.ConversationMessage, 0, len(recent))
	for _, m := range recent {
		if m.IsFacilitatorMessage() {
			out = append(out, external.ConversationMessage{Role: "assistant", Content: m.Content})
			continue
		}
		out = append(out, groupchatusecase.ToGroupConversationMessage(m, uuid.Nil))
	}
	return out
}

// nextTurnRequest は司会に次の話し手を判断させるリクエストを作る
func (r *conversationRun) nextTurnRequest(online []*groupchat.GroupMember) external.PlazaNextTurnRequest {
	recent := r.recent()
	conversation := make([]external.PlazaHistoryItem, 0, len(recent))
	for _, m := range recent {
		conversation = append(conversation, external.PlazaHistoryItem{
			SenderType: string(m.SenderType),
			SenderName: m.SenderName,
			Content:    m.Content,
			CreatedAt:  m.CreatedAt.Format(time.RFC3339),
		})
	}
	req := external.PlazaNextTurnRequest{
		PlazaID:      r.plaza.ID.String(),
		UserName:     r.userName,
		Conversation: conversation,
		OnlineGuests: r.guestCandidates(online),
		Settings: external.PlazaDirectorSettings{
			Mode:            string(r.settings.Mode),
			UserInvolvement: string(r.settings.Involvement),
			Topic:           r.settings.Topic,
		},
	}
	if last := r.lastSpeakerID(); last != "" {
		req.LastSpeakerID = &last
	}
	return req
}

// guestCandidates は判断に渡すゲスト候補（紹介文付き）を作る
func (r *conversationRun) guestCandidates(online []*groupchat.GroupMember) []external.PlazaGuestCandidate {
	candidates := make([]external.PlazaGuestCandidate, 0, len(online))
	for _, m := range online {
		c := external.PlazaGuestCandidate{ID: m.AIAgentID.String(), Name: m.AIAgentName}
		if agent, ok := r.agents[m.AIAgentID]; ok && agent.Description != nil {
			c.Description = *agent.Description
		}
		candidates = append(candidates, c)
	}
	return candidates
}

func turnPayload(turn Turn) map[string]interface{} {
	payload := map[string]interface{}{
		"key":        turn.Key,
		"role":       turn.Role,
		"agent_name": turn.AgentName(),
	}
	if turn.Member != nil {
		payload["agent_id"] = turn.Member.AIAgentID
		payload["agent_icon"] = turn.Member.AIAgentIcon
	}
	return payload
}

// messagePayload はフロントのメッセージ一覧と同じ形（GroupMessageResponse 相当）
func messagePayload(m *groupchat.GroupMessage) map[string]interface{} {
	senderID := ""
	if !m.IsFacilitatorMessage() {
		senderID = m.SenderID.String()
	}
	return map[string]interface{}{
		"id":                m.ID,
		"group_chat_id":     m.GroupChatID,
		"sender_type":       m.SenderType,
		"sender_id":         senderID,
		"sender_name":       m.SenderName,
		"sender_icon":       m.SenderIcon,
		"content":           m.Content,
		"processing_status": m.ProcessingStatus,
		"created_at":        m.CreatedAt.Format(time.RFC3339),
	}
}
