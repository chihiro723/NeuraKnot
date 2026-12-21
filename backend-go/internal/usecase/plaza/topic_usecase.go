package plaza

import (
	"context"
	"fmt"

	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
)

// TopicBreakListLimit は画面に返す区切りの件数（表示中のログ範囲を十分に覆う数）
const TopicBreakListLimit = 50

// TopicUsecase は広場の「新しい話題で始める」（話題の区切り）を扱う
type TopicUsecase struct {
	groupChatRepo groupchat.GroupChatRepository
	messageRepo   groupchat.GroupMessageRepository
	breakRepo     groupchat.PlazaTopicBreakRepository
}

// NewTopicUsecase は話題の区切りユースケースを作成
func NewTopicUsecase(
	groupChatRepo groupchat.GroupChatRepository,
	messageRepo groupchat.GroupMessageRepository,
	breakRepo groupchat.PlazaTopicBreakRepository,
) *TopicUsecase {
	return &TopicUsecase{groupChatRepo: groupChatRepo, messageRepo: messageRepo, breakRepo: breakRepo}
}

// StartNewTopic は区切りを入れる。区切った後にまだ誰も話していなければ、区切りを重ねずに直前の区切りを返す
//
// Errors:
//   - groupchat.ErrPlazaNotFound: 広場が未作成
func (uc *TopicUsecase) StartNewTopic(ctx context.Context, userID uuid.UUID) (*groupchat.PlazaTopicBreak, error) {
	gc, err := uc.groupChatRepo.FindPlazaByUserID(ctx, userID)
	if err != nil {
		return nil, err
	}
	latest, err := uc.breakRepo.FindLatest(ctx, gc.ID)
	if err != nil {
		return nil, fmt.Errorf("find latest topic break: %w", err)
	}
	if latest != nil {
		talked, err := uc.talkedSince(ctx, gc.ID, latest)
		if err != nil {
			return nil, err
		}
		if !talked {
			return latest, nil
		}
	}

	b, err := groupchat.NewPlazaTopicBreak(gc.ID)
	if err != nil {
		return nil, err
	}
	if err := uc.breakRepo.Save(ctx, b); err != nil {
		return nil, fmt.Errorf("save topic break: %w", err)
	}
	return b, nil
}

// talkedSince は区切りの後に発言があるか
func (uc *TopicUsecase) talkedSince(ctx context.Context, plazaID uuid.UUID, b *groupchat.PlazaTopicBreak) (bool, error) {
	last, err := uc.messageRepo.FindByGroupChatID(ctx, plazaID, 1, nil)
	if err != nil {
		return false, fmt.Errorf("find latest plaza message: %w", err)
	}
	return len(b.MessagesSince(last)) > 0, nil
}

// ListTopicBreaks は直近の区切りを古い順で返す（ログ上に区切り線を描くため）
//
// Errors:
//   - groupchat.ErrPlazaNotFound: 広場が未作成
func (uc *TopicUsecase) ListTopicBreaks(ctx context.Context, userID uuid.UUID) ([]*groupchat.PlazaTopicBreak, error) {
	gc, err := uc.groupChatRepo.FindPlazaByUserID(ctx, userID)
	if err != nil {
		return nil, err
	}
	breaks, err := uc.breakRepo.FindRecent(ctx, gc.ID, TopicBreakListLimit)
	if err != nil {
		return nil, fmt.Errorf("find topic breaks: %w", err)
	}
	for i, j := 0, len(breaks)-1; i < j; i, j = i+1, j-1 {
		breaks[i], breaks[j] = breaks[j], breaks[i]
	}
	return breaks, nil
}
