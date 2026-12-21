package plaza

import (
	"context"
	"testing"
	"time"

	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func newTopicFixture(t *testing.T) (*TopicUsecase, *mockMessageRepo, *mockTopicBreakRepo, *groupchat.GroupChat) {
	t.Helper()
	gc, err := groupchat.NewPlazaGroupChat(uuid.New())
	require.NoError(t, err)
	msgs, breaks := newMockMessageRepo(), &mockTopicBreakRepo{}
	return NewTopicUsecase(&mockGroupChatRepo{plaza: gc}, msgs, breaks), msgs, breaks, gc
}

func TestStartNewTopic_DoesNotStackEmptyBreaks(t *testing.T) {
	uc, msgs, breaks, gc := newTopicFixture(t)
	ctx := context.Background()

	first, err := uc.StartNewTopic(ctx, gc.UserID)
	require.NoError(t, err)

	again, err := uc.StartNewTopic(ctx, gc.UserID)
	require.NoError(t, err)
	assert.Equal(t, first.ID, again.ID, "区切りの後に誰も話していなければ重ねない")
	assert.Len(t, breaks.saved, 1)

	msgs.history = []*groupchat.GroupMessage{mustFacilitatorMessage(t, gc.ID, "新しい話題で盛り上がる", time.Now().Add(time.Second))}
	next, err := uc.StartNewTopic(ctx, gc.UserID)
	require.NoError(t, err)
	assert.NotEqual(t, first.ID, next.ID, "話した後なら新しい区切りを入れる")
}

func TestStartNewTopic_PlazaNotFound(t *testing.T) {
	uc, _, _, _ := newTopicFixture(t)

	_, err := uc.StartNewTopic(context.Background(), uuid.New())

	assert.ErrorIs(t, err, groupchat.ErrPlazaNotFound)
}

func TestListTopicBreaks_OldestFirst(t *testing.T) {
	uc, _, breaks, gc := newTopicFixture(t)
	now := time.Now()
	older := &groupchat.PlazaTopicBreak{ID: uuid.New(), PlazaID: gc.ID, CreatedAt: now.Add(-time.Hour)}
	newer := &groupchat.PlazaTopicBreak{ID: uuid.New(), PlazaID: gc.ID, CreatedAt: now}
	breaks.saved = []*groupchat.PlazaTopicBreak{older, newer}

	got, err := uc.ListTopicBreaks(context.Background(), gc.UserID)

	require.NoError(t, err)
	require.Len(t, got, 2)
	assert.Equal(t, older.ID, got[0].ID)
	assert.Equal(t, newer.ID, got[1].ID)
}

func TestPlazaTopicBreak_MessagesSince(t *testing.T) {
	plazaID := uuid.New()
	now := time.Now()
	before := mustFacilitatorMessage(t, plazaID, "before", now.Add(-time.Second))
	after := mustFacilitatorMessage(t, plazaID, "after", now.Add(time.Second))
	b := &groupchat.PlazaTopicBreak{PlazaID: plazaID, CreatedAt: now}
	var none *groupchat.PlazaTopicBreak

	assert.Equal(t, []*groupchat.GroupMessage{after}, b.MessagesSince([]*groupchat.GroupMessage{before, after}))
	assert.Empty(t, b.MessagesSince([]*groupchat.GroupMessage{before}))
	assert.Len(t, none.MessagesSince([]*groupchat.GroupMessage{before, after}), 2, "区切りが無ければ全件")
}
