package persistence

import (
	"context"
	"database/sql"
	"errors"

	"backend-go/internal/domain/ai"

	"github.com/google/uuid"
)

// AIAgentRepository はAI Agentのリポジトリ実装
type AIAgentRepository struct {
	db *sql.DB
}

// NewAIAgentRepository はAI Agentリポジトリを作成
func NewAIAgentRepository(db *sql.DB) ai.Repository {
	return &AIAgentRepository{db: db}
}

// Save はAI Agentを保存
func (r *AIAgentRepository) Save(ctx context.Context, agent *ai.Agent) error {
	query := `
		INSERT INTO ai_agents (
			id, user_id, name, description, avatar_url,
			persona_type, provider, model, temperature, max_tokens,
			system_prompt, tools_enabled, streaming_enabled,
			voice_enabled, realtime_voice, speech_speed,
			voice_max_response_tokens, voice_instructions,
			is_active, message_count, last_chat_at, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5,
			$6, $7, $8, $9, $10,
			$11, $12, $13,
			$14, $15, $16,
			$17, $18,
			$19, $20, $21, $22, $23
		)
	`

	_, err := r.db.ExecContext(
		ctx, query,
		agent.ID, agent.UserID, agent.Name, agent.Description, agent.AvatarURL,
		agent.PersonaType.String(), agent.Provider.String(), agent.Model, agent.Temperature, agent.MaxTokens,
		agent.SystemPrompt, agent.ToolsEnabled, agent.StreamingEnabled,
		agent.VoiceEnabled, agent.RealtimeVoice, agent.SpeechSpeed,
		agent.VoiceMaxResponseTokens, agent.VoiceInstructions,
		agent.IsActive, agent.MessageCount, agent.LastChatAt, agent.CreatedAt, agent.UpdatedAt,
	)
	return err
}

// FindByID はIDでAI Agentを取得
func (r *AIAgentRepository) FindByID(ctx context.Context, id uuid.UUID) (*ai.Agent, error) {
	query := `
		SELECT
			id, user_id, name, description, avatar_url,
			persona_type, provider, model, temperature, max_tokens,
			system_prompt, tools_enabled, streaming_enabled,
			voice_enabled, realtime_voice, speech_speed,
			voice_max_response_tokens, voice_instructions,
			is_active, message_count, last_chat_at, created_at, updated_at
		FROM ai_agents
		WHERE id = $1 AND is_active = true
	`

	agent := &ai.Agent{}
	var personaTypeStr, providerStr string

	err := r.db.QueryRowContext(ctx, query, id).Scan(
		&agent.ID, &agent.UserID, &agent.Name, &agent.Description, &agent.AvatarURL,
		&personaTypeStr, &providerStr, &agent.Model, &agent.Temperature, &agent.MaxTokens,
		&agent.SystemPrompt, &agent.ToolsEnabled, &agent.StreamingEnabled,
		&agent.VoiceEnabled, &agent.RealtimeVoice, &agent.SpeechSpeed,
		&agent.VoiceMaxResponseTokens, &agent.VoiceInstructions,
		&agent.IsActive, &agent.MessageCount, &agent.LastChatAt, &agent.CreatedAt, &agent.UpdatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, errors.New("agent not found")
	}
	if err != nil {
		return nil, err
	}

	// Parse enums
	var personaType ai.PersonaType
	var provider ai.Provider

	personaType, err = ai.ParsePersonaType(personaTypeStr)
	if err != nil {
		return nil, err
	}
	agent.PersonaType = personaType

	provider, err = ai.ParseProvider(providerStr)
	if err != nil {
		return nil, err
	}
	agent.Provider = provider

	return agent, nil
}

// FindByUserID はユーザーIDでAI Agentリストを取得
func (r *AIAgentRepository) FindByUserID(ctx context.Context, userID uuid.UUID) ([]*ai.Agent, error) {
	query := `
		SELECT
			id, user_id, name, description, avatar_url,
			persona_type, provider, model, temperature, max_tokens,
			system_prompt, tools_enabled, streaming_enabled,
			voice_enabled, realtime_voice, speech_speed,
			voice_max_response_tokens, voice_instructions,
			is_active, message_count, last_chat_at, created_at, updated_at
		FROM ai_agents
		WHERE user_id = $1 AND is_active = true
		ORDER BY created_at DESC
	`

	rows, err := r.db.QueryContext(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	agents := []*ai.Agent{}
	for rows.Next() {
		agent := &ai.Agent{}
		var personaTypeStr, providerStr string

		err = rows.Scan(
			&agent.ID, &agent.UserID, &agent.Name, &agent.Description, &agent.AvatarURL,
			&personaTypeStr, &providerStr, &agent.Model, &agent.Temperature, &agent.MaxTokens,
			&agent.SystemPrompt, &agent.ToolsEnabled, &agent.StreamingEnabled,
			&agent.VoiceEnabled, &agent.RealtimeVoice, &agent.SpeechSpeed,
			&agent.VoiceMaxResponseTokens, &agent.VoiceInstructions,
			&agent.IsActive, &agent.MessageCount, &agent.LastChatAt, &agent.CreatedAt, &agent.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}

		// Parse enums
		var personaType ai.PersonaType
		var provider ai.Provider

		personaType, err = ai.ParsePersonaType(personaTypeStr)
		if err != nil {
			return nil, err
		}
		agent.PersonaType = personaType

		provider, err = ai.ParseProvider(providerStr)
		if err != nil {
			return nil, err
		}
		agent.Provider = provider

		agents = append(agents, agent)
	}

	return agents, rows.Err()
}

// Update はAI Agentを更新
func (r *AIAgentRepository) Update(ctx context.Context, agent *ai.Agent) error {
	query := `
		UPDATE ai_agents SET
			name = $2,
			description = $3,
			avatar_url = $4,
			persona_type = $5,
			provider = $6,
			model = $7,
			temperature = $8,
			max_tokens = $9,
			system_prompt = $10,
			tools_enabled = $11,
			streaming_enabled = $12,
			voice_enabled = $13,
			realtime_voice = $14,
			speech_speed = $15,
			voice_max_response_tokens = $16,
			voice_instructions = $17,
			is_active = $18,
			message_count = $19,
			last_chat_at = $20,
			updated_at = $21
		WHERE id = $1
	`

	_, err := r.db.ExecContext(
		ctx, query,
		agent.ID,
		agent.Name, agent.Description, agent.AvatarURL,
		agent.PersonaType.String(), agent.Provider.String(), agent.Model,
		agent.Temperature, agent.MaxTokens,
		agent.SystemPrompt, agent.ToolsEnabled, agent.StreamingEnabled,
		agent.VoiceEnabled, agent.RealtimeVoice, agent.SpeechSpeed,
		agent.VoiceMaxResponseTokens, agent.VoiceInstructions,
		agent.IsActive, agent.MessageCount, agent.LastChatAt, agent.UpdatedAt,
	)
	return err
}

// Delete はAI Agentを削除（完全削除）
func (r *AIAgentRepository) Delete(ctx context.Context, id uuid.UUID) error {
	// 完全削除（ON DELETE CASCADEにより関連データも削除される）
	// - conversations
	// - messages
	// - ai_agent_services
	query := `
		DELETE FROM ai_agents 
		WHERE id = $1
	`

	var err error

	result, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return err
	}

	// 削除された行数を確認
	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return errors.New("ai agent not found")
	}

	return nil
}
