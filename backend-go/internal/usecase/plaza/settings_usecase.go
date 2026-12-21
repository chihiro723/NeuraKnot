package plaza

import (
	"context"
	"fmt"

	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
)

// SettingsUsecase は広場の会話設定の取得・更新
type SettingsUsecase struct {
	groupChatRepo groupchat.GroupChatRepository
	settingsRepo  groupchat.PlazaSettingsRepository
}

// NewSettingsUsecase は広場設定ユースケースを作成
func NewSettingsUsecase(groupChatRepo groupchat.GroupChatRepository, settingsRepo groupchat.PlazaSettingsRepository) *SettingsUsecase {
	return &SettingsUsecase{groupChatRepo: groupChatRepo, settingsRepo: settingsRepo}
}

// GetSettings はユーザーの広場設定を返す（未保存の項目は既定値）
func (uc *SettingsUsecase) GetSettings(ctx context.Context, userID uuid.UUID) (groupchat.PlazaSettings, error) {
	gc, err := uc.groupChatRepo.FindPlazaByUserID(ctx, userID)
	if err != nil {
		return groupchat.PlazaSettings{}, err
	}
	return uc.settingsRepo.FindByPlazaID(ctx, gc.ID)
}

// UpdateSettings は設定を検証して保存する。会話中に変えた場合も次の発言から反映される
//
// Errors:
//   - groupchat.ErrInvalidPlazaSettings: 不正な値
//   - groupchat.ErrPlazaNotFound: 広場が未作成
func (uc *SettingsUsecase) UpdateSettings(ctx context.Context, userID uuid.UUID, settings groupchat.PlazaSettings) (groupchat.PlazaSettings, error) {
	if err := settings.Validate(); err != nil {
		return groupchat.PlazaSettings{}, err
	}
	gc, err := uc.groupChatRepo.FindPlazaByUserID(ctx, userID)
	if err != nil {
		return groupchat.PlazaSettings{}, err
	}
	normalized := settings.Normalized()
	if err := uc.settingsRepo.Save(ctx, gc.ID, normalized); err != nil {
		return groupchat.PlazaSettings{}, fmt.Errorf("save plaza settings: %w", err)
	}
	return normalized, nil
}
