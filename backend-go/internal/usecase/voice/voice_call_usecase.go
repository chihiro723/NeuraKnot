package voice

import (
	"context"
	"errors"
	"fmt"

	"backend-go/internal/domain/ai"
	"backend-go/internal/infrastructure/config"
	"backend-go/internal/infrastructure/external"

	"github.com/google/uuid"
)

var (
	ErrVoiceCallDisabled   = errors.New("voice call is disabled for this agent")
	ErrVoiceCallWebLLM     = errors.New("voice call is not supported for webllm agents")
	ErrVoiceCallNotFound   = errors.New("agent not found")
	ErrVoiceCallAccessDeny = errors.New("access denied")
)

// VoiceCallUsecase は音声通話セッションのユースケース
type VoiceCallUsecase struct {
	agents ai.Repository
	openai *external.OpenAIRealtimeClient
	cfg    *config.OpenAIConfig
}

// NewVoiceCallUsecase はユースケースを作成する
func NewVoiceCallUsecase(agents ai.Repository, openai *external.OpenAIRealtimeClient, cfg *config.OpenAIConfig) *VoiceCallUsecase {
	return &VoiceCallUsecase{
		agents: agents,
		openai: openai,
		cfg:    cfg,
	}
}

// StartWebRTC は所有者チェックのうえ OpenAI に SDP を渡し、アンサー SDP を返す
func (uc *VoiceCallUsecase) StartWebRTC(
	ctx context.Context,
	userID uuid.UUID,
	agentID uuid.UUID,
	sdpOffer string,
	safetyIdentifier string,
) (answerSDP string, err error) {
	agent, err := uc.agents.FindByID(ctx, agentID)
	if err != nil {
		return "", ErrVoiceCallNotFound
	}
	if agent.UserID != userID {
		return "", ErrVoiceCallAccessDeny
	}
	if agent.Provider.IsClientRuntime() {
		return "", ErrVoiceCallWebLLM
	}
	if !agent.CanStartVoiceCall() {
		return "", ErrVoiceCallDisabled
	}

	model := uc.cfg.RealtimeModel
	if model == "" {
		model = "gpt-realtime-2.1-mini"
	}

	agent.ApplyVoiceDefaults()
	if err := agent.ValidateVoiceSettings(); err != nil {
		return "", fmt.Errorf("invalid voice settings: %w", err)
	}
	session := external.NewRealtimeSessionFromAgent(agent, model)

	answerSDP, status, err := uc.openai.CreateWebRTCCall(ctx, sdpOffer, session, safetyIdentifier)
	if err != nil {
		if status >= 400 && status < 500 {
			return "", fmt.Errorf("openai client error: %w", err)
		}
		return "", err
	}
	return answerSDP, nil
}