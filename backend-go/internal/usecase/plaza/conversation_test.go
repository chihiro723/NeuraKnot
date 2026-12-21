package plaza

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"backend-go/internal/domain/billing"
	"backend-go/internal/domain/conversation"
	"backend-go/internal/domain/groupchat"
	"backend-go/internal/infrastructure/external"
	"backend-go/internal/usecase/usage"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// --- turn selection ---

func onlineMember(name string) *groupchat.GroupMember {
	return &groupchat.GroupMember{ID: uuid.New(), AIAgentID: uuid.New(), AIAgentName: name, IsOnline: true}
}

func decide(speaker string) *external.PlazaNextTurn {
	return &external.PlazaNextTurn{NextSpeaker: speaker, Intent: "intent-" + speaker}
}

func TestResolveTurn_AcceptsValidDecision(t *testing.T) {
	a, b := onlineMember("A"), onlineMember("B")
	online := []*groupchat.GroupMember{a, b}

	turn := resolveTurn(decide(b.AIAgentID.String()), online, a.AIAgentID.String(), nil)
	assert.Equal(t, b, turn.Member)
	assert.Equal(t, "intent-"+b.AIAgentID.String(), turn.Intent)

	turn = resolveTurn(decide(facilitatorSpeakerID), online, a.AIAgentID.String(), nil)
	assert.Equal(t, TurnRoleFacilitator, turn.Role)
}

func TestResolveTurn_RejectsRepeatAndUnknownWithFairFallback(t *testing.T) {
	a, b, c := onlineMember("A"), onlineMember("B"), onlineMember("C")
	online := []*groupchat.GroupMember{a, b, c}
	spoken := map[uuid.UUID]int{a.AIAgentID: 3, b.AIAgentID: 1, c.AIAgentID: 2}

	turn := resolveTurn(decide(a.AIAgentID.String()), online, a.AIAgentID.String(), spoken)
	assert.Equal(t, b, turn.Member, "直前と同じ話し手は不可。一番長く話していない B")

	turn = resolveTurn(decide(uuid.New().String()), online, "", spoken)
	assert.Equal(t, b, turn.Member, "候補外 ID はフォールバック")

	turn = resolveTurn(decide(facilitatorSpeakerID), online, facilitatorSpeakerID, map[uuid.UUID]int{a.AIAgentID: 0})
	assert.Equal(t, b, turn.Member, "司会の連続は不可。一度も話していないゲストが最優先")
}

func TestSoleCandidate_AlternatesWithSingleGuest(t *testing.T) {
	a := onlineMember("A")
	online := []*groupchat.GroupMember{a}

	turn, ok := soleCandidate(online, a.AIAgentID.String())
	require.True(t, ok)
	assert.Equal(t, TurnRoleFacilitator, turn.Role, "ゲスト1人が話した直後は司会")

	turn, ok = soleCandidate(online, facilitatorSpeakerID)
	require.True(t, ok)
	assert.Equal(t, a, turn.Member, "司会の直後はそのゲスト")

	_, ok = soleCandidate(online, "")
	assert.False(t, ok, "ユーザー発言の直後は司会とゲストの2択なので判断する")
}

// --- SendMessageStream ---

type mockMessageRepo struct {
	mu      sync.Mutex
	saved   []*groupchat.GroupMessage
	byID    map[uuid.UUID]*groupchat.GroupMessage
	history []*groupchat.GroupMessage // FindByGroupChatID が返す過去ログ（古い順）
}

func newMockMessageRepo() *mockMessageRepo {
	return &mockMessageRepo{byID: make(map[uuid.UUID]*groupchat.GroupMessage)}
}

func (m *mockMessageRepo) Save(ctx context.Context, msg *groupchat.GroupMessage) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if msg.IsUserMessage() {
		msg.SenderName = "ちひろ"
	}
	m.saved = append(m.saved, msg)
	m.byID[msg.ID] = msg
	return nil
}

func (m *mockMessageRepo) FindByID(ctx context.Context, id uuid.UUID) (*groupchat.GroupMessage, error) {
	return m.byID[id], nil
}

func (m *mockMessageRepo) FindByGroupChatID(ctx context.Context, groupChatID uuid.UUID, limit int, before *uuid.UUID) ([]*groupchat.GroupMessage, error) {
	if len(m.history) > limit {
		return m.history[len(m.history)-limit:], nil
	}
	return m.history, nil
}

// mockTopicBreakRepo は話題の区切り
type mockTopicBreakRepo struct {
	latest *groupchat.PlazaTopicBreak
	saved  []*groupchat.PlazaTopicBreak
	err    error
}

func (m *mockTopicBreakRepo) Save(ctx context.Context, b *groupchat.PlazaTopicBreak) error {
	m.saved = append(m.saved, b)
	m.latest = b
	return m.err
}

func (m *mockTopicBreakRepo) FindLatest(ctx context.Context, plazaID uuid.UUID) (*groupchat.PlazaTopicBreak, error) {
	return m.latest, m.err
}

func (m *mockTopicBreakRepo) FindRecent(ctx context.Context, plazaID uuid.UUID, limit int) ([]*groupchat.PlazaTopicBreak, error) {
	out := make([]*groupchat.PlazaTopicBreak, 0, len(m.saved))
	for i := len(m.saved) - 1; i >= 0 && len(out) < limit; i-- {
		out = append(out, m.saved[i])
	}
	return out, m.err
}

func (m *mockMessageRepo) FindHistoryBeforeMessage(ctx context.Context, groupChatID, messageID uuid.UUID) ([]*groupchat.GroupMessage, error) {
	return nil, nil
}

func (m *mockMessageRepo) Update(ctx context.Context, msg *groupchat.GroupMessage) error {
	return nil
}

// spoken は保存順の話し手名（ユーザーは除く）
func (m *mockMessageRepo) spoken() []string {
	var names []string
	for _, msg := range m.saved {
		if !msg.IsUserMessage() {
			names = append(names, msg.SenderName)
		}
	}
	return names
}

type mockUsage struct {
	sessions  int
	auxiliary int
}

func (m *mockUsage) RecordSessionUsage(ctx context.Context, s *conversation.ChatSession) error {
	m.sessions++
	return nil
}

func (m *mockUsage) RecordAuxiliaryUsage(ctx context.Context, in usage.AuxiliaryUsageInput) error {
	m.auxiliary++
	return nil
}

// mockLimits は allowTurns 回までは送信可、それ以降は上限到達を返す（会話を止めるため）
type mockLimits struct {
	allowTurns int
	calls      int
}

func (m *mockLimits) CheckTokenLimit(ctx context.Context, userID uuid.UUID) (bool, *billing.TokenUsage, billing.TierLimits, error) {
	m.calls++
	return m.calls <= m.allowTurns, nil, billing.TierLimits{}, nil
}

type mockConversationAI struct {
	decisions   []*external.PlazaNextTurn // 判断の呼び出し順に返す（尽きたらエラー）
	directorErr error
	failAgent   string
	calls       int
	requests    []external.ChatRequest
	afterTurn   func(n int) // n 回目の発話生成後のフック
}

func (m *mockConversationAI) PlazaNextTurn(ctx context.Context, req external.PlazaNextTurnRequest) (*external.PlazaNextTurn, error) {
	if m.directorErr != nil || m.calls >= len(m.decisions) {
		m.calls++
		return nil, errors.New("director unavailable")
	}
	d := m.decisions[m.calls]
	m.calls++
	return d, nil
}

func (m *mockConversationAI) ChatStream(ctx context.Context, req external.ChatRequest) (<-chan external.StreamEvent, <-chan error) {
	m.requests = append(m.requests, req)
	events := make(chan external.StreamEvent, 4)
	errs := make(chan error, 1)
	name := *req.AgentConfig.AgentName
	if name == m.failAgent {
		errs <- errors.New("boom")
	} else {
		events <- external.StreamEvent{Type: "token", Content: name + "の"}
		events <- external.StreamEvent{Type: "token", Content: "発言"}
		events <- external.StreamEvent{Type: "done", Metadata: &external.AIMetadata{TokensUsed: external.TokenUsage{Prompt: 10, Completion: 5, Total: 15}}}
	}
	close(errs)
	close(events)
	if m.afterTurn != nil {
		m.afterTurn(len(m.requests))
	}
	return events, errs
}

// maxTurnsSettings は自動停止が他のテストの停止条件に割り込まないよう、上限いっぱいにした既定設定
func maxTurnsSettings() groupchat.PlazaSettings {
	s := groupchat.DefaultPlazaSettings()
	s.AutoStopTurns = groupchat.PlazaAutoStopMaxTurns
	return s
}

// mockSettingsRepo は会話中に書き換えられる広場設定
type mockSettingsRepo struct {
	mu       sync.Mutex
	settings groupchat.PlazaSettings
	err      error
}

func (m *mockSettingsRepo) FindByPlazaID(ctx context.Context, plazaID uuid.UUID) (groupchat.PlazaSettings, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.settings, m.err
}

func (m *mockSettingsRepo) Save(ctx context.Context, plazaID uuid.UUID, s groupchat.PlazaSettings) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.settings = s
	return m.err
}

func (m *mockSettingsRepo) update(fn func(*groupchat.PlazaSettings)) {
	m.mu.Lock()
	defer m.mu.Unlock()
	fn(&m.settings)
}

type conversationFixture struct {
	uc       *ConversationUsecase
	settings *mockSettingsRepo
	breaks   *mockTopicBreakRepo
	userID   uuid.UUID
	ai       *mockConversationAI
	msgs     *mockMessageRepo
	usage    *mockUsage
	limits   *mockLimits
	members  []*groupchat.GroupMember
}

// newConversationFixture は A,B,C の3エージェントがいる広場を作る（online で指定した名前だけオンライン）
func newConversationFixture(t *testing.T, allowTurns int, online ...string) *conversationFixture {
	t.Helper()
	userID := uuid.New()
	gc, err := groupchat.NewPlazaGroupChat(userID)
	require.NoError(t, err)

	memRepo := newMockMemberRepo()
	lister := &mockAgentLister{}
	var members []*groupchat.GroupMember
	for i, name := range []string{"A", "B", "C"} {
		agent := testAgent(userID)
		agent.Name = name
		agent.Model = "gpt-4.1"
		agent.MaxTokens = 1500
		lister.agents = append(lister.agents, agent)
		m := mustMember(gc.ID, agent.ID, i)
		m.AIAgentName = name
		for _, o := range online {
			if o == name {
				m.IsOnline = true
			}
		}
		require.NoError(t, memRepo.Save(context.Background(), m))
		members = append(members, m)
	}

	f := &conversationFixture{
		userID: userID, ai: &mockConversationAI{}, msgs: newMockMessageRepo(),
		usage: &mockUsage{}, limits: &mockLimits{allowTurns: allowTurns}, members: members,
		settings: &mockSettingsRepo{settings: maxTurnsSettings()}, breaks: &mockTopicBreakRepo{},
	}
	f.uc = NewConversationUsecase(&mockGroupChatRepo{plaza: gc}, memRepo, f.msgs, f.settings, f.breaks, lister, f.usage, f.limits, f.ai)
	f.uc.intervalFor = func(groupchat.PlazaTempo) time.Duration { return 0 }
	return f
}

func (f *conversationFixture) id(i int) string {
	return f.members[i].AIAgentID.String()
}

func (f *conversationFixture) run(t *testing.T, ctx context.Context) []StreamEvent {
	t.Helper()
	events := make(chan StreamEvent, 256)
	err := f.uc.SendMessageStream(ctx, SendMessageInput{UserID: f.userID, Content: "週末なにしよう"}, events)
	require.NoError(t, err)
	var got []StreamEvent
	for e := range events {
		got = append(got, e)
	}
	return got
}

func eventNames(events []StreamEvent) string {
	names := make([]string, 0, len(events))
	for _, e := range events {
		if e.Event != "turn_chunk" {
			names = append(names, e.Event)
		}
	}
	return strings.Join(names, ",")
}

func endReason(t *testing.T, events []StreamEvent) EndReason {
	t.Helper()
	last := events[len(events)-1]
	require.Equal(t, "conversation_end", last.Event)
	return last.Data.(map[string]interface{})["reason"].(EndReason)
}

func TestSendMessageStream_DirectorPicksEachTurnUntilStopped(t *testing.T) {
	f := newConversationFixture(t, 5, "A", "B", "C")
	f.ai.decisions = []*external.PlazaNextTurn{
		decide(f.id(1)), decide(facilitatorSpeakerID), decide(f.id(0)),
	}

	events := f.run(t, context.Background())

	assert.Equal(t, []string{groupchat.FacilitatorDisplayName, "B", groupchat.FacilitatorDisplayName, "A"}, f.msgs.spoken()[:4],
		"ユーザー発言の直後は司会が受けて、以降は毎ターン判断どおりに話す")
	assert.Equal(t, EndReasonTokenLimit, endReason(t, events))
	assert.Equal(t, 4, f.ai.calls, "司会の受け以外は1発言ごとに次の話し手を判断する")
	assert.Equal(t, groupchat.ProcessingStatusCompleted, f.msgs.saved[0].ProcessingStatus)
	assert.Equal(t, 3, f.usage.sessions, "ゲスト3発言はセッションとして記録")
	assert.Contains(t, *f.ai.requests[0].AgentConfig.CustomSystemPrompt, "話を振ってくれました")

	for _, req := range f.ai.requests {
		require.NotNil(t, req.AgentConfig.ToolGuidance)
		assert.False(t, *req.AgentConfig.ToolGuidance)
	}
	assert.Equal(t, 1500, f.ai.requests[1].AgentConfig.MaxTokens, "ゲストはエージェント本来の上限で話す")
}

func TestSendMessageStream_StopsWhenClientDisconnects(t *testing.T) {
	f := newConversationFixture(t, groupchat.PlazaAutoStopMaxTurns, "A", "B")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	f.ai.afterTurn = func(n int) {
		if n == 3 {
			cancel()
		}
	}

	events := f.run(t, ctx)

	assert.NotContains(t, eventNames(events), "conversation_end", "停止はクライアント操作なので終了イベントは送らない")
	assert.Equal(t, groupchat.ProcessingStatusCancelled, f.msgs.saved[0].ProcessingStatus)
	assert.LessOrEqual(t, len(f.msgs.spoken()), 3)
}

func TestSendMessageStream_NoOnlineInvitesOnce(t *testing.T) {
	f := newConversationFixture(t, groupchat.PlazaAutoStopMaxTurns)

	events := f.run(t, context.Background())

	assert.Equal(t, "user_message_saved,turn_start,turn_complete,conversation_end", eventNames(events))
	assert.Equal(t, EndReasonNoGuests, endReason(t, events))
	assert.Equal(t, 0, f.ai.calls)
	assert.Equal(t, []string{groupchat.FacilitatorDisplayName}, f.msgs.spoken())
}

func TestSendMessageStream_DirectorFailureRotatesFairly(t *testing.T) {
	f := newConversationFixture(t, 4, "A", "B", "C")
	f.ai.directorErr = errors.New("down")

	f.run(t, context.Background())

	assert.Equal(t, []string{groupchat.FacilitatorDisplayName, "A", "B", "C"}, f.msgs.spoken(), "判断できなくても一番長く話していない人へ回す")
}

func TestSendMessageStream_PicksUpAttendanceChangesMidConversation(t *testing.T) {
	f := newConversationFixture(t, 3, "A")
	f.ai.afterTurn = func(n int) {
		if n == 2 {
			f.members[0].IsOnline = false
			f.members[1].IsOnline = true
		}
	}
	f.ai.decisions = []*external.PlazaNextTurn{decide(f.id(1))}

	f.run(t, context.Background())

	spoken := f.msgs.spoken()
	require.Len(t, spoken, 3)
	assert.Equal(t, "A", spoken[1])
	assert.NotContains(t, spoken[2:], "A", "オフラインにしたら次のターンから話さない")
	assert.Contains(t, spoken[2:], "B", "オンラインにしたら次のターンから参加する")
}

func TestSendMessageStream_StopsAfterConsecutiveFailures(t *testing.T) {
	f := newConversationFixture(t, groupchat.PlazaAutoStopMaxTurns, "A")
	f.ai.failAgent = "A"
	f.ai.decisions = []*external.PlazaNextTurn{decide(f.id(0))}

	events := f.run(t, context.Background())

	assert.Contains(t, eventNames(events), "turn_failed")
	assert.Equal(t, EndReasonTooManyFailures, endReason(t, events))
}

func TestSendMessageStream_GuestSeesFacilitatorAsLabeledUser(t *testing.T) {
	f := newConversationFixture(t, 2, "A")

	f.run(t, context.Background())

	require.Len(t, f.ai.requests, 2)
	guestReq := f.ai.requests[1]
	require.Equal(t, "A", *guestReq.AgentConfig.AgentName)
	last := guestReq.ConversationHistory[len(guestReq.ConversationHistory)-1]
	assert.Equal(t, "user", last.Role)
	assert.Contains(t, last.Content, "【"+groupchat.FacilitatorDisplayName+"】")
}

func TestSendMessageStream_FacilitatorChecksInAfterGuestStreak(t *testing.T) {
	f := newConversationFixture(t, 6, "A", "B", "C")
	f.ai.decisions = []*external.PlazaNextTurn{decide(f.id(0)), decide(f.id(1)), decide(f.id(2)), decide(f.id(0))}

	f.run(t, context.Background())

	mc := groupchat.FacilitatorDisplayName
	assert.Equal(t, []string{mc, "A", "B", "C", mc, "A"}, f.msgs.spoken(),
		"ゲストが続けて話したら司会が必ず割って入る")
	checkIn := *f.ai.requests[4].AgentConfig.CustomSystemPrompt
	assert.Contains(t, checkIn, "割って入って")
	assert.NotContains(t, checkIn, "まだ話していないゲスト", "全員話した後は静かな人の案内を出さない")
}

func TestFacilitatorDuty(t *testing.T) {
	guest := uuid.NewString()
	duty := func(last string, streak, turnsLeft int) (Turn, bool) {
		return facilitatorDuty(dutyState{lastSpeakerID: last, guestStreak: streak, checkInAfter: 3, turnsLeft: turnsLeft})
	}

	turn, ok := duty("", 0, 0)
	require.True(t, ok)
	assert.Equal(t, CueOpening, turn.Cue, "ユーザー発言の直後は最後の1発言でも司会が受ける")

	_, ok = duty(guest, 2, 5)
	assert.False(t, ok)

	turn, ok = duty(guest, 3, 5)
	require.True(t, ok)
	assert.Equal(t, CueCheckIn, turn.Cue)

	_, ok = duty(guest, 3, 1)
	assert.False(t, ok, "次が締めなら割って入らない（司会が2回続くのを避ける）")

	turn, ok = duty(guest, 1, 0)
	require.True(t, ok)
	assert.Equal(t, CueClosing, turn.Cue, "最後の発言は司会が締める")

	_, ok = duty(facilitatorSpeakerID, 0, 0)
	assert.False(t, ok, "直前が司会なら締めを重ねない")
}

func TestSendMessageStream_FacilitatorClosesAtAutoStop(t *testing.T) {
	f := newConversationFixture(t, groupchat.PlazaAutoStopMaxTurns, "A", "B")
	f.settings.settings.AutoStopTurns = 4
	f.ai.decisions = []*external.PlazaNextTurn{decide(f.id(0)), decide(f.id(1))}

	events := f.run(t, context.Background())

	mc := groupchat.FacilitatorDisplayName
	assert.Equal(t, []string{mc, "A", "B", mc}, f.msgs.spoken(), "最後の発言は司会の締め")
	assert.Equal(t, EndReasonAutoStop, endReason(t, events))
	closing := *f.ai.requests[3].AgentConfig.CustomSystemPrompt
	assert.Contains(t, closing, "締め")
	assert.Contains(t, closing, "誰かを名指しして話を振ったりはしない")
	assert.NotContains(t, closing, "まだ話していないゲスト")
}

func TestSendMessageStream_HistoryStartsAtTopicBreak(t *testing.T) {
	f := newConversationFixture(t, 1, "A")
	plazaID := f.uc.groupChatRepo.(*mockGroupChatRepo).plaza.ID
	now := time.Now()
	old := mustFacilitatorMessage(t, plazaID, "前の話題", now.Add(-2*time.Minute))
	recent := mustFacilitatorMessage(t, plazaID, "新しい話題", now.Add(-time.Minute))
	f.msgs.history = []*groupchat.GroupMessage{old, recent}
	f.breaks.latest = &groupchat.PlazaTopicBreak{ID: uuid.New(), PlazaID: plazaID, CreatedAt: now.Add(-90 * time.Second)}

	f.run(t, context.Background())

	history := f.ai.requests[0].ConversationHistory
	require.Len(t, history, 2, "区切り以降の1件 + 今回のユーザー発言")
	assert.Equal(t, "新しい話題", history[0].Content)
}

func TestSendMessageStream_TopicBreakLoadFailureUsesFullHistory(t *testing.T) {
	f := newConversationFixture(t, 1, "A")
	plazaID := f.uc.groupChatRepo.(*mockGroupChatRepo).plaza.ID
	f.msgs.history = []*groupchat.GroupMessage{mustFacilitatorMessage(t, plazaID, "前の話題", time.Now().Add(-time.Minute))}
	f.breaks.err = errors.New("db down")

	f.run(t, context.Background())

	assert.Len(t, f.ai.requests[0].ConversationHistory, 2, "区切りが読めなくても会話は止めない")
}

func mustFacilitatorMessage(t *testing.T, plazaID uuid.UUID, content string, at time.Time) *groupchat.GroupMessage {
	t.Helper()
	m, err := groupchat.NewFacilitatorMessage(plazaID, content, nil)
	require.NoError(t, err)
	m.CreatedAt = at
	return m
}

// --- settings ---

func TestSendMessageStream_PresenceHighChecksInSooner(t *testing.T) {
	f := newConversationFixture(t, 4, "A", "B", "C")
	f.settings.settings.Presence = groupchat.PresenceHigh
	f.ai.decisions = []*external.PlazaNextTurn{decide(f.id(0)), decide(f.id(1))}

	f.run(t, context.Background())

	mc := groupchat.FacilitatorDisplayName
	assert.Equal(t, []string{mc, "A", "B", mc}, f.msgs.spoken(), "出しゃばり度「高」はゲスト2発言で割って入る")
}

func TestSendMessageStream_UserAutoStopByTurns(t *testing.T) {
	f := newConversationFixture(t, groupchat.PlazaAutoStopMaxTurns, "A")
	f.settings.settings.AutoStopTurns = 7

	events := f.run(t, context.Background())

	assert.Equal(t, EndReasonAutoStop, endReason(t, events))
	assert.Len(t, f.msgs.spoken(), 7, "設定した発言数ちょうどで止まる")
}

func TestSendMessageStream_SettingsChangeMidConversation(t *testing.T) {
	f := newConversationFixture(t, 3, "A")
	f.ai.afterTurn = func(n int) {
		if n == 1 {
			f.settings.update(func(s *groupchat.PlazaSettings) {
				s.Mode = groupchat.PlazaModeDebate
				s.Energy = groupchat.EnergyWild
				s.Topic = "冬の怪談"
			})
		}
	}

	f.run(t, context.Background())

	require.Len(t, f.ai.requests, 3)
	first := *f.ai.requests[0].AgentConfig.CustomSystemPrompt
	guest := f.ai.requests[1]
	assert.Contains(t, first, "自由な雑談")
	assert.Contains(t, *guest.AgentConfig.CustomSystemPrompt, "討論", "次の発言からモードが反映される")
	assert.Contains(t, *guest.AgentConfig.CustomSystemPrompt, "冬の怪談")
	assert.InDelta(t, f.ai.requests[0].AgentConfig.Temperature+0.1, f.ai.requests[2].AgentConfig.Temperature, 0.001,
		"司会 0.9 → 盛り上がり「カオス」で上限 1.0")
}

func TestSendMessageStream_SettingsLoadFailureKeepsTalking(t *testing.T) {
	f := newConversationFixture(t, 2, "A")
	f.settings.err = errors.New("db down")

	events := f.run(t, context.Background())

	assert.Equal(t, EndReasonTokenLimit, endReason(t, events))
	assert.Len(t, f.msgs.spoken(), 2, "設定が読めなくても既定値で会話を続ける")
}

func TestFacilitatorPrompt_PersonaAndWatchMode(t *testing.T) {
	a := onlineMember("A")
	s := groupchat.DefaultPlazaSettings()
	s.Persona = groupchat.PersonaRadio
	s.Involvement = groupchat.InvolvementWatch

	prompt := facilitatorSystemPrompt("ちひろ", Turn{Role: TurnRoleFacilitator, Cue: CueCheckIn}, []*groupchat.GroupMember{a}, nil, s)

	assert.Contains(t, prompt, "ラジオ DJ")
	assert.Contains(t, prompt, "観覧中")
	assert.NotContains(t, prompt, "ちひろさんに振る", "観覧中はユーザーに振らせない")
}

func TestTemperatureFor(t *testing.T) {
	assert.InDelta(t, 0.5, temperatureFor(0.7, groupchat.EnergyCalm), 0.001)
	assert.InDelta(t, 1.0, temperatureFor(0.9, groupchat.EnergyWild), 0.001, "共通上限で止める")
	assert.InDelta(t, 1.5, temperatureFor(1.5, groupchat.EnergyNormal), 0.001, "元から高い値は下げない")
	assert.InDelta(t, 0.0, temperatureFor(0.1, groupchat.EnergyCalm), 0.001)
}
