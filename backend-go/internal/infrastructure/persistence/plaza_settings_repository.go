package persistence

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"

	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
)

// plazaSettingsRecord は plaza_settings 列の JSON 表現（ドメインに JSON タグを持ち込まないための変換用）
type plazaSettingsRecord struct {
	Mode          string `json:"mode,omitempty"`
	Presence      string `json:"facilitator_presence,omitempty"`
	Tempo         string `json:"tempo,omitempty"`
	Length        string `json:"speech_length,omitempty"`
	AutoStopTurns int    `json:"auto_stop_turns,omitempty"`
	Persona       string `json:"facilitator_persona,omitempty"`
	Involvement   string `json:"user_involvement,omitempty"`
	Energy        string `json:"energy,omitempty"`
	Topic         string `json:"topic,omitempty"`
}

func toPlazaSettingsRecord(s groupchat.PlazaSettings) plazaSettingsRecord {
	return plazaSettingsRecord{
		Mode: string(s.Mode), Presence: string(s.Presence), Tempo: string(s.Tempo),
		Length: string(s.Length), AutoStopTurns: s.AutoStopTurns, Persona: string(s.Persona),
		Involvement: string(s.Involvement), Energy: string(s.Energy), Topic: s.Topic,
	}
}

func (r plazaSettingsRecord) toDomain() groupchat.PlazaSettings {
	return groupchat.PlazaSettings{
		Mode:          groupchat.PlazaMode(r.Mode),
		Presence:      groupchat.FacilitatorPresence(r.Presence),
		Tempo:         groupchat.PlazaTempo(r.Tempo),
		Length:        groupchat.SpeechLength(r.Length),
		AutoStopTurns: r.AutoStopTurns,
		Persona:       groupchat.FacilitatorPersona(r.Persona),
		Involvement:   groupchat.UserInvolvement(r.Involvement),
		Energy:        groupchat.PlazaEnergy(r.Energy),
		Topic:         r.Topic,
	}.Normalized()
}

// PlazaSettingsRepositoryImpl は group_chats.plaza_settings を読み書きする
type PlazaSettingsRepositoryImpl struct {
	db *sql.DB
}

// NewPlazaSettingsRepository は広場設定リポジトリを作成
func NewPlazaSettingsRepository(db *sql.DB) groupchat.PlazaSettingsRepository {
	return &PlazaSettingsRepositoryImpl{db: db}
}

// FindByPlazaID は設定を取得する（未保存の項目は既定値）
func (r *PlazaSettingsRepositoryImpl) FindByPlazaID(ctx context.Context, plazaID uuid.UUID) (groupchat.PlazaSettings, error) {
	var raw []byte
	err := r.db.QueryRowContext(ctx,
		`SELECT plaza_settings FROM group_chats WHERE id = $1 AND is_plaza = true`, plazaID,
	).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return groupchat.PlazaSettings{}, groupchat.ErrPlazaNotFound
	}
	if err != nil {
		return groupchat.PlazaSettings{}, err
	}
	var rec plazaSettingsRecord
	if err := json.Unmarshal(raw, &rec); err != nil {
		return groupchat.PlazaSettings{}, fmt.Errorf("decode plaza settings: %w", err)
	}
	return rec.toDomain(), nil
}

// Save は設定を保存する
func (r *PlazaSettingsRepositoryImpl) Save(ctx context.Context, plazaID uuid.UUID, settings groupchat.PlazaSettings) error {
	raw, err := json.Marshal(toPlazaSettingsRecord(settings))
	if err != nil {
		return fmt.Errorf("encode plaza settings: %w", err)
	}
	result, err := r.db.ExecContext(ctx,
		`UPDATE group_chats SET plaza_settings = $2, updated_at = NOW() WHERE id = $1 AND is_plaza = true`,
		plazaID, raw,
	)
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return groupchat.ErrPlazaNotFound
	}
	return nil
}
