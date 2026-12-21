package groupchat

import (
	"context"
	"testing"

	domaingroupchat "backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type plazaGuardGroupChatRepo struct {
	gc *domaingroupchat.GroupChat
}

func (r *plazaGuardGroupChatRepo) Save(ctx context.Context, gc *domaingroupchat.GroupChat) error {
	return nil
}

func (r *plazaGuardGroupChatRepo) FindByID(ctx context.Context, id uuid.UUID) (*domaingroupchat.GroupChat, error) {
	return r.gc, nil
}

func (r *plazaGuardGroupChatRepo) FindByUserID(ctx context.Context, userID uuid.UUID) ([]*domaingroupchat.GroupChat, error) {
	return nil, nil
}

func (r *plazaGuardGroupChatRepo) FindPlazaByUserID(ctx context.Context, userID uuid.UUID) (*domaingroupchat.GroupChat, error) {
	return nil, domaingroupchat.ErrPlazaNotFound
}

func (r *plazaGuardGroupChatRepo) Update(ctx context.Context, gc *domaingroupchat.GroupChat) error {
	return nil
}

func (r *plazaGuardGroupChatRepo) Delete(ctx context.Context, id uuid.UUID) error {
	return nil
}

func TestMentionStream_RejectsPlaza(t *testing.T) {
	userID := uuid.New()
	gc, err := domaingroupchat.NewPlazaGroupChat(userID)
	require.NoError(t, err)

	uc := &GroupMessageUsecase{groupChatRepo: &plazaGuardGroupChatRepo{gc: gc}}

	assert.ErrorIs(t, uc.EnsureMentionStreamAllowed(context.Background(), gc.ID), domaingroupchat.ErrPlazaRequiresPlazaStream)

	events := make(chan StreamEvent, 1)
	err = uc.SendMessageStream(context.Background(), SendMessageStreamInput{
		UserID: userID, GroupChatID: gc.ID, Content: "hi", Mentions: "all",
	}, events)
	assert.ErrorIs(t, err, domaingroupchat.ErrPlazaRequiresPlazaStream)
}

func TestMentionStream_AllowsNormalGroup(t *testing.T) {
	gc, err := domaingroupchat.NewGroupChat(uuid.New(), "通常", "")
	require.NoError(t, err)

	uc := &GroupMessageUsecase{groupChatRepo: &plazaGuardGroupChatRepo{gc: gc}}
	assert.NoError(t, uc.EnsureMentionStreamAllowed(context.Background(), gc.ID))
}

func TestReorderMembers_RejectsPlaza(t *testing.T) {
	userID := uuid.New()
	gc, err := domaingroupchat.NewPlazaGroupChat(userID)
	require.NoError(t, err)

	uc := &GroupChatUsecase{groupChatRepo: &plazaGuardGroupChatRepo{gc: gc}}
	err = uc.ReorderMembers(context.Background(), ReorderMembersInput{UserID: userID, GroupChatID: gc.ID})
	assert.Error(t, err)
}

func TestDeleteGroupChat_RejectsPlaza(t *testing.T) {
	userID := uuid.New()
	gc, err := domaingroupchat.NewPlazaGroupChat(userID)
	require.NoError(t, err)

	uc := &GroupChatUsecase{
		groupChatRepo: &plazaGuardGroupChatRepo{gc: gc},
	}

	err = uc.DeleteGroupChat(context.Background(), userID, gc.ID)
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "plaza group cannot be deleted")
}