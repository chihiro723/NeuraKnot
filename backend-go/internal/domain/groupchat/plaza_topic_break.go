package groupchat

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
)

// PlazaTopicBreak は広場の「新しい話題」の区切り。
// 区切りより前の発言はログとして残すが、司会とゲストには見せない（前の話題に引きずられないため）
type PlazaTopicBreak struct {
	ID        uuid.UUID
	PlazaID   uuid.UUID
	CreatedAt time.Time
}

// NewPlazaTopicBreak は現在時刻の区切りを作る
func NewPlazaTopicBreak(plazaID uuid.UUID) (*PlazaTopicBreak, error) {
	if plazaID == uuid.Nil {
		return nil, errors.New("plaza ID is required")
	}
	return &PlazaTopicBreak{ID: uuid.New(), PlazaID: plazaID, CreatedAt: time.Now()}, nil
}

// MessagesSince は区切り以降の発言だけを返す（b が nil なら全件）。messages は古い順を前提とする
func (b *PlazaTopicBreak) MessagesSince(messages []*GroupMessage) []*GroupMessage {
	if b == nil {
		return messages
	}
	for i, m := range messages {
		if !m.CreatedAt.Before(b.CreatedAt) {
			return messages[i:]
		}
	}
	return nil
}

// PlazaTopicBreakRepository は話題の区切りの永続化
type PlazaTopicBreakRepository interface {
	Save(ctx context.Context, b *PlazaTopicBreak) error
	// FindLatest は最新の区切り（一度も区切っていなければ nil, nil）
	FindLatest(ctx context.Context, plazaID uuid.UUID) (*PlazaTopicBreak, error)
	// FindRecent は新しい順に最大 limit 件
	FindRecent(ctx context.Context, plazaID uuid.UUID, limit int) ([]*PlazaTopicBreak, error)
}
