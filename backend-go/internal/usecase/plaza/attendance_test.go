package plaza

import (
	"context"
	"testing"

	"backend-go/internal/domain/ai"
	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// newAttendanceFixture は全員オフラインの広場（A,B,C,D の順）を作る
func newAttendanceFixture(t *testing.T) (*Usecase, uuid.UUID, []*groupchat.GroupMember) {
	t.Helper()
	userID := uuid.New()
	gc, err := groupchat.NewPlazaGroupChat(userID)
	require.NoError(t, err)

	memRepo := newMockMemberRepo()
	agents := make([]*ai.Agent, 0, 4)
	members := make([]*groupchat.GroupMember, 0, 4)
	for i := 0; i < 4; i++ {
		agent := testAgent(userID)
		agents = append(agents, agent)
		m := mustMember(gc.ID, agent.ID, i)
		require.NoError(t, memRepo.Save(context.Background(), m))
		members = append(members, m)
	}

	uc := NewUsecase(&mockGroupChatRepo{plaza: gc}, memRepo, &mockAgentLister{agents: agents})
	return uc, userID, members
}

func memberIDs(members []*groupchat.GroupMember) []uuid.UUID {
	ids := make([]uuid.UUID, len(members))
	for i, m := range members {
		ids[i] = m.ID
	}
	return ids
}

func TestToggleMemberAttendance_MovesOnlineToLeft(t *testing.T) {
	uc, userID, m := newAttendanceFixture(t)
	a, b, c, d := m[0], m[1], m[2], m[3]

	got, err := uc.ToggleMemberAttendance(context.Background(), userID, b.ID)
	require.NoError(t, err)
	assert.Equal(t, []uuid.UUID{b.ID, a.ID, c.ID, d.ID}, memberIDs(got))
	assert.True(t, b.IsOnline)

	got, err = uc.ToggleMemberAttendance(context.Background(), userID, d.ID)
	require.NoError(t, err)
	assert.Equal(t, []uuid.UUID{b.ID, d.ID, a.ID, c.ID}, memberIDs(got), "後からオンラインにしたメンバーはオンラインブロックの末尾")

	for i, mem := range got {
		assert.Equal(t, i, mem.DisplayOrder)
	}
}

func TestToggleMemberAttendance_BackToOffline(t *testing.T) {
	uc, userID, m := newAttendanceFixture(t)
	a, b, c, d := m[0], m[1], m[2], m[3]

	_, err := uc.ToggleMemberAttendance(context.Background(), userID, b.ID)
	require.NoError(t, err)
	got, err := uc.ToggleMemberAttendance(context.Background(), userID, b.ID)
	require.NoError(t, err)

	assert.False(t, b.IsOnline)
	assert.Equal(t, []uuid.UUID{b.ID, a.ID, c.ID, d.ID}, memberIDs(got), "オフラインに戻ってもオフラインブロック先頭に留まる")
}

func TestToggleMemberAttendance_UnknownMember(t *testing.T) {
	uc, userID, _ := newAttendanceFixture(t)

	_, err := uc.ToggleMemberAttendance(context.Background(), userID, uuid.New())
	assert.ErrorIs(t, err, groupchat.ErrPlazaMemberNotFound)
}

func TestToggleMemberAttendance_OtherUsersPlaza(t *testing.T) {
	uc, _, m := newAttendanceFixture(t)

	_, err := uc.ToggleMemberAttendance(context.Background(), uuid.New(), m[0].ID)
	assert.ErrorIs(t, err, groupchat.ErrPlazaNotFound)
}

func TestSync_NewAgentJoinsAtOfflineBlockEnd(t *testing.T) {
	uc, userID, m := newAttendanceFixture(t)
	_, err := uc.ToggleMemberAttendance(context.Background(), userID, m[0].ID)
	require.NoError(t, err)

	newAgent := testAgent(userID)
	lister := uc.agents.(*mockAgentLister)
	lister.agents = append(lister.agents, newAgent)

	result, err := uc.GetOrCreatePlaza(context.Background(), userID)
	require.NoError(t, err)
	members := result.Plaza.Members
	require.Len(t, members, 5)

	assert.Equal(t, m[0].ID, members[0].ID, "オンラインは左端のまま")
	assert.True(t, members[0].IsOnline)
	last := members[len(members)-1]
	assert.Equal(t, newAgent.ID, last.AIAgentID, "新規はオフラインブロックの末尾")
	assert.False(t, last.IsOnline)
}
