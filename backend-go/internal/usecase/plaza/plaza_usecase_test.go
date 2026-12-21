package plaza

import (
	"context"
	"sort"
	"testing"
	"time"

	"backend-go/internal/domain/ai"
	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type mockGroupChatRepo struct {
	plaza       *groupchat.GroupChat
	saved       []*groupchat.GroupChat
	findPlazaFn func(ctx context.Context, userID uuid.UUID) (*groupchat.GroupChat, error)
}

func (m *mockGroupChatRepo) Save(ctx context.Context, gc *groupchat.GroupChat) error {
	copy := *gc
	m.saved = append(m.saved, &copy)
	if gc.IsPlaza {
		m.plaza = &copy
	}
	return nil
}

func (m *mockGroupChatRepo) FindByID(ctx context.Context, id uuid.UUID) (*groupchat.GroupChat, error) {
	if m.plaza != nil && m.plaza.ID == id {
		return m.plaza, nil
	}
	return nil, groupchat.ErrPlazaNotFound
}

func (m *mockGroupChatRepo) FindByUserID(ctx context.Context, userID uuid.UUID) ([]*groupchat.GroupChat, error) {
	return nil, nil
}

func (m *mockGroupChatRepo) FindPlazaByUserID(ctx context.Context, userID uuid.UUID) (*groupchat.GroupChat, error) {
	if m.findPlazaFn != nil {
		return m.findPlazaFn(ctx, userID)
	}
	if m.plaza != nil && m.plaza.UserID == userID {
		return m.plaza, nil
	}
	return nil, groupchat.ErrPlazaNotFound
}

func (m *mockGroupChatRepo) Update(ctx context.Context, gc *groupchat.GroupChat) error {
	return nil
}

func (m *mockGroupChatRepo) Delete(ctx context.Context, id uuid.UUID) error {
	return nil
}

type mockMemberRepo struct {
	byGroup map[uuid.UUID][]*groupchat.GroupMember
}

func newMockMemberRepo() *mockMemberRepo {
	return &mockMemberRepo{byGroup: make(map[uuid.UUID][]*groupchat.GroupMember)}
}

func (m *mockMemberRepo) Save(ctx context.Context, member *groupchat.GroupMember) error {
	m.byGroup[member.GroupChatID] = append(m.byGroup[member.GroupChatID], member)
	return nil
}

func (m *mockMemberRepo) FindByGroupChatID(ctx context.Context, groupChatID uuid.UUID) ([]*groupchat.GroupMember, error) {
	return m.byGroup[groupChatID], nil
}

func (m *mockMemberRepo) FindByID(ctx context.Context, id uuid.UUID) (*groupchat.GroupMember, error) {
	return nil, nil
}

func (m *mockMemberRepo) Delete(ctx context.Context, id uuid.UUID) error {
	return nil
}

func (m *mockMemberRepo) UpdateDisplayOrders(ctx context.Context, orders map[uuid.UUID]int) error {
	m.applyOrders(orders)
	return nil
}

func (m *mockMemberRepo) UpdateAttendance(ctx context.Context, memberID uuid.UUID, isOnline bool, orders map[uuid.UUID]int) error {
	for _, members := range m.byGroup {
		for _, mem := range members {
			if mem.ID == memberID {
				mem.IsOnline = isOnline
			}
		}
	}
	m.applyOrders(orders)
	return nil
}

// applyOrders は表示順を更新し、実 DB の ORDER BY display_order と同じ並びに保つ
func (m *mockMemberRepo) applyOrders(orders map[uuid.UUID]int) {
	for groupID, members := range m.byGroup {
		for _, mem := range members {
			if order, ok := orders[mem.ID]; ok {
				mem.DisplayOrder = order
			}
		}
		sort.SliceStable(members, func(i, j int) bool {
			return members[i].DisplayOrder < members[j].DisplayOrder
		})
		m.byGroup[groupID] = members
	}
}

func (m *mockMemberRepo) ExistsByGroupChatAndAgent(ctx context.Context, groupChatID, aiAgentID uuid.UUID) (bool, error) {
	for _, mem := range m.byGroup[groupChatID] {
		if mem.AIAgentID == aiAgentID {
			return true, nil
		}
	}
	return false, nil
}

type mockAgentLister struct {
	agents []*ai.Agent
}

func (m *mockAgentLister) FindByUserID(ctx context.Context, userID uuid.UUID) ([]*ai.Agent, error) {
	return m.agents, nil
}

func testAgent(userID uuid.UUID) *ai.Agent {
	return &ai.Agent{
		ID:        uuid.New(),
		UserID:    userID,
		Name:      "Agent",
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
}

func TestGetOrCreatePlaza_NoAgents(t *testing.T) {
	userID := uuid.New()
	uc := NewUsecase(&mockGroupChatRepo{}, newMockMemberRepo(), &mockAgentLister{})

	result, err := uc.GetOrCreatePlaza(context.Background(), userID)
	require.NoError(t, err)
	assert.Nil(t, result.Plaza)
}

func TestGetOrCreatePlaza_CreatesOnce(t *testing.T) {
	userID := uuid.New()
	agent := testAgent(userID)
	gcRepo := &mockGroupChatRepo{}
	memRepo := newMockMemberRepo()
	uc := NewUsecase(gcRepo, memRepo, &mockAgentLister{agents: []*ai.Agent{agent}})

	result, err := uc.GetOrCreatePlaza(context.Background(), userID)
	require.NoError(t, err)
	require.NotNil(t, result.Plaza)
	assert.True(t, result.Plaza.IsPlaza)
	assert.Len(t, gcRepo.saved, 1)

	result2, err := uc.GetOrCreatePlaza(context.Background(), userID)
	require.NoError(t, err)
	assert.Equal(t, result.Plaza.ID, result2.Plaza.ID)
	assert.Len(t, gcRepo.saved, 1)
}

func TestGetOrCreatePlaza_SyncsNewAgent(t *testing.T) {
	userID := uuid.New()
	agent1 := testAgent(userID)
	agent2 := testAgent(userID)
	gc, err := groupchat.NewPlazaGroupChat(userID)
	require.NoError(t, err)
	gcRepo := &mockGroupChatRepo{plaza: gc}
	memRepo := newMockMemberRepo()
	require.NoError(t, memRepo.Save(context.Background(), mustMember(gc.ID, agent1.ID, 0)))

	uc := NewUsecase(gcRepo, memRepo, &mockAgentLister{agents: []*ai.Agent{agent1, agent2}})
	result, err := uc.GetOrCreatePlaza(context.Background(), userID)
	require.NoError(t, err)
	require.Len(t, result.Plaza.Members, 2)
}

func TestOnAgentCreated_AddsToExistingPlaza(t *testing.T) {
	userID := uuid.New()
	agent1 := testAgent(userID)
	agent2 := testAgent(userID)
	gc, err := groupchat.NewPlazaGroupChat(userID)
	require.NoError(t, err)
	gcRepo := &mockGroupChatRepo{plaza: gc}
	memRepo := newMockMemberRepo()
	require.NoError(t, memRepo.Save(context.Background(), mustMember(gc.ID, agent1.ID, 0)))

	uc := NewUsecase(gcRepo, memRepo, &mockAgentLister{agents: []*ai.Agent{agent1, agent2}})
	require.NoError(t, uc.OnAgentCreated(context.Background(), userID, agent2.ID))

	members, err := memRepo.FindByGroupChatID(context.Background(), gc.ID)
	require.NoError(t, err)
	assert.Len(t, members, 2)
}

func mustMember(groupID, agentID uuid.UUID, order int) *groupchat.GroupMember {
	m, err := groupchat.NewGroupMember(groupID, agentID, order)
	if err != nil {
		panic(err)
	}
	return m
}
