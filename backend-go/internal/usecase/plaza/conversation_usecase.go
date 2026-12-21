package plaza

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"backend-go/internal/domain/ai"
	"backend-go/internal/domain/billing"
	"backend-go/internal/domain/conversation"
	"backend-go/internal/domain/groupchat"
	"backend-go/internal/infrastructure/external"
	groupchatusecase "backend-go/internal/usecase/groupchat"
	"backend-go/internal/usecase/usage"

	"github.com/google/uuid"
)

// ConversationAIClient は広場の会話で使う AI サーバー呼び出し
type ConversationAIClient interface {
	ChatStream(ctx context.Context, req external.ChatRequest) (<-chan external.StreamEvent, <-chan error)
	PlazaNextTurn(ctx context.Context, req external.PlazaNextTurnRequest) (*external.PlazaNextTurn, error)
}

// AgentFinder はゲストのエージェント設定を取得する
type AgentFinder interface {
	FindByUserID(ctx context.Context, userID uuid.UUID) ([]*ai.Agent, error)
}

// ConversationUsageRecorder はトークン使用量の記録先
type ConversationUsageRecorder interface {
	RecordSessionUsage(ctx context.Context, session *conversation.ChatSession) error
	RecordAuxiliaryUsage(ctx context.Context, in usage.AuxiliaryUsageInput) error
}

// TokenLimitChecker は利用上限の確認（会話が続く間、ターンごとに確認する）
type TokenLimitChecker interface {
	CheckTokenLimit(ctx context.Context, userID uuid.UUID) (bool, *billing.TokenUsage, billing.TierLimits, error)
}

// StreamEvent は広場 SSE のイベント（グループチャットと同じ形式）
type StreamEvent = groupchatusecase.StreamEvent

// ConversationUsecase はユーザー発言をきっかけに、司会が1発言ごとに次の話し手を決めながら
// 停止されるまで雑談を続ける
type ConversationUsecase struct {
	groupChatRepo groupchat.GroupChatRepository
	memberRepo    groupchat.GroupMemberRepository
	messageRepo   groupchat.GroupMessageRepository
	settingsRepo  groupchat.PlazaSettingsRepository
	breakRepo     groupchat.PlazaTopicBreakRepository
	agents        AgentFinder
	usage         ConversationUsageRecorder
	limits        TokenLimitChecker
	ai            ConversationAIClient
	// intervalFor はテンポ設定に応じた発言間隔（テストでは待たないよう差し替える）
	intervalFor func(groupchat.PlazaTempo) time.Duration
}

// NewConversationUsecase は広場の会話ユースケースを作成
func NewConversationUsecase(
	groupChatRepo groupchat.GroupChatRepository,
	memberRepo groupchat.GroupMemberRepository,
	messageRepo groupchat.GroupMessageRepository,
	settingsRepo groupchat.PlazaSettingsRepository,
	breakRepo groupchat.PlazaTopicBreakRepository,
	agents AgentFinder,
	usageRecorder ConversationUsageRecorder,
	limits TokenLimitChecker,
	aiClient ConversationAIClient,
) *ConversationUsecase {
	return &ConversationUsecase{
		groupChatRepo: groupChatRepo,
		memberRepo:    memberRepo,
		messageRepo:   messageRepo,
		settingsRepo:  settingsRepo,
		breakRepo:     breakRepo,
		agents:        agents,
		usage:         usageRecorder,
		limits:        limits,
		ai:            aiClient,
		intervalFor:   turnInterval,
	}
}

// SendMessageInput は広場への発言
type SendMessageInput struct {
	UserID  uuid.UUID
	Content string
}

// SendMessageStream はユーザー発言を保存し、停止（接続切断）されるまで会話をストリーミングする。
// events はこの関数が閉じる。1発言の失敗では会話を止めず turn_failed を送って続行する。
func (uc *ConversationUsecase) SendMessageStream(ctx context.Context, input SendMessageInput, events chan<- StreamEvent) error {
	defer close(events)

	run, err := uc.prepare(ctx, input, events)
	if err != nil {
		emitEvent(ctx, events, "error", map[string]interface{}{"message": "広場にメッセージを送信できませんでした"})
		return err
	}
	run.emit("user_message_saved", messagePayload(run.userMessage))

	reason := uc.converse(ctx, run)
	if reason == endReasonCancelled {
		uc.finish(run, groupchat.ProcessingStatusCancelled)
		return nil
	}
	uc.finish(run, groupchat.ProcessingStatusCompleted)
	run.emit("conversation_end", map[string]interface{}{"reason": reason})
	return nil
}

// converse は終了条件に当たるまで「次の話し手を決める → 話す」を繰り返す
func (uc *ConversationUsecase) converse(ctx context.Context, run *conversationRun) EndReason {
	failures := 0
	for n := 1; ; n++ {
		if reason, stop := uc.shouldStop(ctx, run, n); stop {
			return reason
		}
		online, err := uc.loadStage(ctx, run)
		if err != nil {
			log.Printf("ERROR: plaza load online members: %v", err)
			return EndReasonError
		}
		if len(online) == 0 {
			uc.runTurn(ctx, run, Turn{Key: turnKey(n), Role: TurnRoleFacilitator, Invite: true}, online)
			return EndReasonNoGuests
		}

		turn := uc.nextTurn(ctx, run, online, run.settings.AutoStopTurns-n)
		turn.Key = turnKey(n)
		if uc.runTurn(ctx, run, turn, online) {
			failures = 0
		} else {
			failures++
		}
		if failures >= maxConsecutiveFailures {
			return EndReasonTooManyFailures
		}
		if !sleepCtx(ctx, uc.intervalFor(run.settings.Tempo)) {
			return endReasonCancelled
		}
	}
}

// shouldStop は停止（切断）・暴走防止・利用上限を確認する
func (uc *ConversationUsecase) shouldStop(ctx context.Context, run *conversationRun, n int) (EndReason, bool) {
	if ctx.Err() != nil {
		return endReasonCancelled, true
	}
	if reason, stop := autoStopReached(run, n); stop {
		return reason, true
	}
	canSend, _, _, err := uc.limits.CheckTokenLimit(ctx, run.plaza.UserID)
	if err != nil {
		if ctx.Err() != nil {
			return endReasonCancelled, true
		}
		log.Printf("WARN: plaza token limit check failed, continuing: %v", err)
		return "", false
	}
	if !canSend {
		return EndReasonTokenLimit, true
	}
	return "", false
}

// autoStopReached はユーザーが設定した発言数に達したかを確認する（上限値は放置時の暴走防止も兼ねる）
func autoStopReached(run *conversationRun, n int) (EndReason, bool) {
	if n > run.settings.AutoStopTurns {
		return EndReasonAutoStop, true
	}
	return "", false
}

// loadStage は最新の在席と設定を読む（会話中にユーザーが変えたら次のターンから反映する）。
// 設定の読み込みに失敗しても会話は止めず、直前の設定で続ける
func (uc *ConversationUsecase) loadStage(ctx context.Context, run *conversationRun) ([]*groupchat.GroupMember, error) {
	members, err := uc.memberRepo.FindByGroupChatID(ctx, run.plaza.ID)
	if err != nil {
		return nil, err
	}
	if settings, err := uc.settingsRepo.FindByPlazaID(ctx, run.plaza.ID); err != nil {
		log.Printf("WARN: plaza settings reload failed, keeping previous: %v", err)
	} else {
		run.settings = settings
	}
	return onlineMembers(members), nil
}

// nextTurn は次の話し手を決める。司会の出番はコードで保証し、それ以外は判断 LLM に任せる。
// turnsLeft はこの発言の後に自動停止まで残る発言数。判断に失敗しても会話は止めない
func (uc *ConversationUsecase) nextTurn(ctx context.Context, run *conversationRun, online []*groupchat.GroupMember, turnsLeft int) Turn {
	last := run.lastSpeakerID()
	duty := dutyState{
		lastSpeakerID: last,
		guestStreak:   run.guestStreak(),
		checkInAfter:  checkInAfter(run.settings.Presence),
		turnsLeft:     turnsLeft,
	}
	if turn, ok := facilitatorDuty(duty); ok {
		return turn
	}
	if turn, ok := soleCandidate(online, last); ok {
		return turn
	}
	decision, err := uc.ai.PlazaNextTurn(ctx, run.nextTurnRequest(online))
	if err != nil {
		log.Printf("WARN: plaza director failed, falling back: %v", err)
		decision = nil
	} else {
		uc.recordDirectorUsage(ctx, run.plaza.UserID, decision.TokenUsage)
	}
	return resolveTurn(decision, online, last, run.lastSpokenAt())
}

// runTurn は1発言を生成・保存し、結果をイベントで通知する。成功したら true
func (uc *ConversationUsecase) runTurn(ctx context.Context, run *conversationRun, turn Turn, online []*groupchat.GroupMember) bool {
	run.emit("turn_start", turnPayload(turn))

	var msg *groupchat.GroupMessage
	var err error
	if turn.Role == TurnRoleGuest {
		msg, err = uc.generateGuest(ctx, run, turn)
	} else {
		msg, err = uc.generateFacilitator(ctx, run, turn, online)
	}
	if err != nil {
		if ctx.Err() == nil {
			log.Printf("ERROR: plaza turn %s failed: %v", turn.Key, err)
			run.emit("turn_failed", map[string]interface{}{"key": turn.Key, "message": "発言を生成できませんでした"})
		}
		return false
	}

	run.produced = append(run.produced, msg)
	run.emit("turn_complete", map[string]interface{}{"key": turn.Key, "message": messagePayload(msg)})
	return true
}

func turnKey(n int) string {
	return fmt.Sprintf("turn:%d", n)
}

// sleepCtx は d だけ待つ。途中で ctx が終われば false
func sleepCtx(ctx context.Context, d time.Duration) bool {
	if d <= 0 {
		return ctx.Err() == nil
	}
	timer := time.NewTimer(d)
	defer timer.Stop()
	select {
	case <-timer.C:
		return true
	case <-ctx.Done():
		return false
	}
}

// prepare は広場・直近履歴・エージェントを読み込み、ユーザー発言を保存する
func (uc *ConversationUsecase) prepare(ctx context.Context, input SendMessageInput, events chan<- StreamEvent) (*conversationRun, error) {
	content := strings.TrimSpace(input.Content)
	if content == "" {
		return nil, errors.New("content is required")
	}

	gc, err := uc.groupChatRepo.FindPlazaByUserID(ctx, input.UserID)
	if err != nil {
		return nil, fmt.Errorf("find plaza: %w", err)
	}
	history, err := uc.loadHistory(ctx, gc.ID)
	if err != nil {
		return nil, err
	}
	agents, err := uc.agents.FindByUserID(ctx, input.UserID)
	if err != nil {
		return nil, fmt.Errorf("find agents: %w", err)
	}

	userMessage, err := uc.saveUserMessage(ctx, gc.ID, input.UserID, content)
	if err != nil {
		return nil, err
	}

	return &conversationRun{
		ctx:         ctx,
		events:      events,
		plaza:       gc,
		userMessage: userMessage,
		userName:    displayNameOrDefault(userMessage.SenderName),
		history:     history,
		agents:      indexAgents(agents),
		settings:    groupchat.DefaultPlazaSettings(),
	}, nil
}

// loadHistory は直近の過去ログのうち、最新の話題の区切り以降だけを返す（前の話題に引きずられないため）。
// 区切りが読めなくても会話は止めず、区切りなしとして扱う
func (uc *ConversationUsecase) loadHistory(ctx context.Context, plazaID uuid.UUID) ([]*groupchat.GroupMessage, error) {
	history, err := uc.messageRepo.FindByGroupChatID(ctx, plazaID, HistoryLimit, nil)
	if err != nil {
		return nil, fmt.Errorf("find plaza history: %w", err)
	}
	latest, err := uc.breakRepo.FindLatest(ctx, plazaID)
	if err != nil {
		log.Printf("WARN: plaza topic break load failed, using full history: %v", err)
		return history, nil
	}
	return latest.MessagesSince(history), nil
}

func (uc *ConversationUsecase) saveUserMessage(ctx context.Context, plazaID, userID uuid.UUID, content string) (*groupchat.GroupMessage, error) {
	msg, err := groupchat.NewUserMessage(plazaID, userID, content)
	if err != nil {
		return nil, fmt.Errorf("create user message: %w", err)
	}
	msg.UpdateProcessingStatus(groupchat.ProcessingStatusProcessing)
	if err := uc.messageRepo.Save(ctx, msg); err != nil {
		return nil, fmt.Errorf("save user message: %w", err)
	}
	saved, err := uc.messageRepo.FindByID(ctx, msg.ID)
	if err != nil {
		return nil, fmt.Errorf("reload user message: %w", err)
	}
	return saved, nil
}

// finish はユーザー発言の処理状態を確定する（切断後でも記録できるようキャンセルを切り離す）
func (uc *ConversationUsecase) finish(run *conversationRun, status groupchat.ProcessingStatus) {
	run.userMessage.UpdateProcessingStatus(status)
	if err := uc.messageRepo.Update(context.WithoutCancel(run.ctx), run.userMessage); err != nil {
		log.Printf("WARN: failed to update plaza user message status: %v", err)
	}
}

func indexAgents(agents []*ai.Agent) map[uuid.UUID]*ai.Agent {
	byID := make(map[uuid.UUID]*ai.Agent, len(agents))
	for _, a := range agents {
		byID[a.ID] = a
	}
	return byID
}

func displayNameOrDefault(name string) string {
	if strings.TrimSpace(name) == "" {
		return "ユーザー"
	}
	return name
}
