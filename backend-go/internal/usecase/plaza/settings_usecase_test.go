package plaza

import (
	"context"
	"errors"
	"testing"

	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSettingsUsecase_UpdateValidatesAndNormalizes(t *testing.T) {
	userID := uuid.New()
	gc, err := groupchat.NewPlazaGroupChat(userID)
	require.NoError(t, err)
	repo := &mockSettingsRepo{settings: groupchat.DefaultPlazaSettings()}
	uc := NewSettingsUsecase(&mockGroupChatRepo{plaza: gc}, repo)

	in := groupchat.DefaultPlazaSettings()
	in.Mode = groupchat.PlazaModeDebate
	in.Topic = "  きのこ vs たけのこ  "
	got, err := uc.UpdateSettings(context.Background(), userID, in)
	require.NoError(t, err)
	assert.Equal(t, groupchat.PlazaModeDebate, got.Mode)
	assert.Equal(t, "きのこ vs たけのこ", got.Topic)
	assert.Equal(t, got, repo.settings)

	in.Tempo = "warp"
	_, err = uc.UpdateSettings(context.Background(), userID, in)
	assert.True(t, errors.Is(err, groupchat.ErrInvalidPlazaSettings))
	assert.Equal(t, groupchat.PlazaModeDebate, repo.settings.Mode, "不正な値は保存しない")
}

func TestPlazaSettings_AutoStopTurnsRange(t *testing.T) {
	s := groupchat.DefaultPlazaSettings()
	assert.Equal(t, 5, s.AutoStopTurns)

	s.AutoStopTurns = groupchat.PlazaAutoStopMinTurns - 1
	assert.ErrorIs(t, s.Validate(), groupchat.ErrInvalidPlazaSettings)
	assert.Equal(t, 5, s.Normalized().AutoStopTurns, "古いデータ（未設定=0）は既定値")

	s.AutoStopTurns = 100
	assert.ErrorIs(t, s.Validate(), groupchat.ErrInvalidPlazaSettings)
	assert.Equal(t, 5, s.Normalized().AutoStopTurns, "以前の上限100で保存した値も既定値に戻す")

	s.AutoStopTurns = 20
	assert.NoError(t, s.Validate())

	s.Mode = "ogiri"
	assert.Equal(t, groupchat.PlazaModeCasual, s.Normalized().Mode, "削除したモードの保存値は雑談に戻す")
}
