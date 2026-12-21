package external

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
)

// PlazaHistoryItem は司会の判断に渡す会話の1発言
type PlazaHistoryItem struct {
	SenderType string `json:"sender_type"`
	SenderName string `json:"sender_name,omitempty"`
	Content    string `json:"content"`
	CreatedAt  string `json:"created_at"`
}

// PlazaGuestCandidate は話し手にできるゲスト（オンラインのエージェント）
type PlazaGuestCandidate struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description,omitempty"`
}

// PlazaNextTurnRequest は「次に誰が話すか」の判断リクエスト
type PlazaNextTurnRequest struct {
	PlazaID       string                `json:"plaza_id"`
	UserName      string                `json:"user_name"`
	Conversation  []PlazaHistoryItem    `json:"conversation"`
	OnlineGuests  []PlazaGuestCandidate `json:"online_guests"`
	LastSpeakerID *string               `json:"last_speaker_id,omitempty"`
	Settings      PlazaDirectorSettings `json:"settings"`
}

// PlazaDirectorSettings は話し手の選び方に影響するユーザー設定
type PlazaDirectorSettings struct {
	Mode            string `json:"mode"`
	UserInvolvement string `json:"user_involvement"`
	Topic           string `json:"topic,omitempty"`
}

// PlazaTokenUsage は司会の判断に使ったトークン
type PlazaTokenUsage struct {
	Prompt     int    `json:"prompt"`
	Completion int    `json:"completion"`
	Total      int    `json:"total"`
	Provider   string `json:"provider,omitempty"`
	Model      string `json:"model,omitempty"`
}

// PlazaNextTurn は司会が決めた次の話し手
type PlazaNextTurn struct {
	// NextSpeaker はエージェントID、または司会自身なら "facilitator"
	NextSpeaker string           `json:"next_speaker"`
	Intent      string           `json:"intent"`
	TokenUsage  *PlazaTokenUsage `json:"token_usage,omitempty"`
}

// PlazaNextTurn は直前の発言までの流れから次の話し手を Python に判断させる
func (c *AIClient) PlazaNextTurn(ctx context.Context, req PlazaNextTurnRequest) (*PlazaNextTurn, error) {
	body, err := json.Marshal(req)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal plaza next turn request: %w", err)
	}

	httpReq, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		fmt.Sprintf("%s/api/v1/plaza/turn/next", c.baseURL),
		bytes.NewBuffer(body),
	)
	if err != nil {
		return nil, fmt.Errorf("failed to create plaza next turn request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("failed to send plaza next turn request: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read plaza next turn response: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("plaza director returned error: %d - %s", resp.StatusCode, string(respBody))
	}

	var turn PlazaNextTurn
	if err := json.Unmarshal(respBody, &turn); err != nil {
		return nil, fmt.Errorf("failed to unmarshal plaza next turn: %w", err)
	}
	return &turn, nil
}
