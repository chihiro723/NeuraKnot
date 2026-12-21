package persistence

import (
	"context"
	"database/sql"
	"errors"

	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
)

// PlazaTopicBreakRepositoryImpl は plaza_topic_breaks を読み書きする
type PlazaTopicBreakRepositoryImpl struct {
	db *sql.DB
}

// NewPlazaTopicBreakRepository は話題の区切りリポジトリを作成
func NewPlazaTopicBreakRepository(db *sql.DB) groupchat.PlazaTopicBreakRepository {
	return &PlazaTopicBreakRepositoryImpl{db: db}
}

// Save は区切りを保存する
func (r *PlazaTopicBreakRepositoryImpl) Save(ctx context.Context, b *groupchat.PlazaTopicBreak) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO plaza_topic_breaks (id, group_chat_id, created_at) VALUES ($1, $2, $3)`,
		b.ID, b.PlazaID, b.CreatedAt,
	)
	return err
}

// FindLatest は最新の区切り（一度も区切っていなければ nil, nil）
func (r *PlazaTopicBreakRepositoryImpl) FindLatest(ctx context.Context, plazaID uuid.UUID) (*groupchat.PlazaTopicBreak, error) {
	b := &groupchat.PlazaTopicBreak{}
	err := r.db.QueryRowContext(ctx,
		`SELECT id, group_chat_id, created_at FROM plaza_topic_breaks
		 WHERE group_chat_id = $1 ORDER BY created_at DESC LIMIT 1`, plazaID,
	).Scan(&b.ID, &b.PlazaID, &b.CreatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return b, nil
}

// FindRecent は新しい順に最大 limit 件
func (r *PlazaTopicBreakRepositoryImpl) FindRecent(ctx context.Context, plazaID uuid.UUID, limit int) ([]*groupchat.PlazaTopicBreak, error) {
	rows, err := r.db.QueryContext(ctx,
		`SELECT id, group_chat_id, created_at FROM plaza_topic_breaks
		 WHERE group_chat_id = $1 ORDER BY created_at DESC LIMIT $2`, plazaID, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var breaks []*groupchat.PlazaTopicBreak
	for rows.Next() {
		b := &groupchat.PlazaTopicBreak{}
		if err := rows.Scan(&b.ID, &b.PlazaID, &b.CreatedAt); err != nil {
			return nil, err
		}
		breaks = append(breaks, b)
	}
	return breaks, rows.Err()
}
