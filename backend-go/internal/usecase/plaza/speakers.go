package plaza

import (
	"context"
	"fmt"
	"log"

	"backend-go/internal/domain/ai"
	"backend-go/internal/domain/conversation"
	"backend-go/internal/domain/groupchat"
	"backend-go/internal/infrastructure/external"
	"backend-go/internal/usecase/usage"

	"github.com/google/uuid"
)

// generateFacilitator は司会の発言を生成して保存する
func (uc *ConversationUsecase) generateFacilitator(ctx context.Context, run *conversationRun, turn Turn, online []*groupchat.GroupMember) (*groupchat.GroupMessage, error) {
	prompt := facilitatorSystemPrompt(run.userName, turn, online, run.quietGuests(online), run.settings)
	name := groupchat.FacilitatorDisplayName
	noTools := false

	res, err := streamCompletion(ctx, uc.ai, external.ChatRequest{
		UserID:              run.plaza.UserID.String(),
		UserName:            run.userName,
		ConversationID:      run.plaza.ID.String(),
		Message:             facilitatorInstruction(),
		ConversationHistory: run.facilitatorConversation(),
		AgentConfig: external.AgentConfig{
			Provider:           FacilitatorProvider,
			Model:              FacilitatorModel,
			Temperature:        temperatureFor(FacilitatorTemperature, run.settings.Energy),
			MaxTokens:          FacilitatorMaxTokens,
			Persona:            "none",
			CustomSystemPrompt: &prompt,
			AgentName:          &name,
			ToolGuidance:       &noTools,
		},
	}, run.deltaEmitter(turn))
	if err != nil {
		return nil, err
	}

	msg, err := groupchat.NewFacilitatorMessage(run.plaza.ID, res.Content, &run.userMessage.ID)
	if err != nil {
		return nil, err
	}
	if err := uc.messageRepo.Save(ctx, msg); err != nil {
		return nil, fmt.Errorf("save facilitator message: %w", err)
	}

	tokens := res.Metadata.TokensUsed
	uc.recordAuxiliary(ctx, run.plaza.UserID, FacilitatorProvider, FacilitatorModel, tokens.Prompt, tokens.Completion)
	return msg, nil
}

// generateGuest はゲスト（エージェント）の発言を生成して保存する
func (uc *ConversationUsecase) generateGuest(ctx context.Context, run *conversationRun, turn Turn) (*groupchat.GroupMessage, error) {
	agent, ok := run.agents[turn.Member.AIAgentID]
	if !ok {
		return nil, fmt.Errorf("guest agent %s not found", turn.Member.AIAgentID)
	}

	prompt := guestSystemPrompt(agent.GetSystemPrompt(), run.userName, turn, run.previousSpeaker(), run.settings)
	name := agent.Name
	noTools := false

	res, err := streamCompletion(ctx, uc.ai, external.ChatRequest{
		UserID:              run.plaza.UserID.String(),
		UserName:            run.userName,
		ConversationID:      run.plaza.ID.String(),
		Message:             guestInstruction(agent.Name),
		ConversationHistory: run.guestConversation(agent.ID),
		AgentConfig: external.AgentConfig{
			Provider:           string(agent.Provider),
			Model:              agent.Model,
			Temperature:        temperatureFor(agent.Temperature, run.settings.Energy),
			MaxTokens:          guestMaxTokens(agent),
			Persona:            agent.PersonaType.String(),
			CustomSystemPrompt: &prompt,
			AgentName:          &name,
			ToolGuidance:       &noTools,
		},
	}, run.deltaEmitter(turn))
	if err != nil {
		return nil, err
	}

	msg, err := groupchat.NewAIMessage(run.plaza.ID, agent.ID, res.Content, &run.userMessage.ID, nil)
	if err != nil {
		return nil, err
	}
	msg.SenderName = turn.Member.AIAgentName
	msg.SenderIcon = turn.Member.AIAgentIcon
	if err := uc.messageRepo.Save(ctx, msg); err != nil {
		return nil, fmt.Errorf("save guest message: %w", err)
	}

	uc.recordGuestSession(ctx, run, agent, msg, res.Metadata)
	return msg, nil
}

// guestMaxTokens はエージェント本来の上限を使う（広場だからといって短くしない）
func guestMaxTokens(agent *ai.Agent) int {
	if agent.MaxTokens > 0 {
		return agent.MaxTokens
	}
	return DefaultGuestMaxTokens
}

// recordGuestSession はゲスト発言のトークン使用量をセッションとして記録し、メッセージに紐付ける
func (uc *ConversationUsecase) recordGuestSession(ctx context.Context, run *conversationRun, agent *ai.Agent, msg *groupchat.GroupMessage, meta external.AIMetadata) {
	tokens := meta.TokensUsed
	if tokens.Total == 0 {
		return
	}
	recordCtx := context.WithoutCancel(ctx)
	session := conversation.NewGroupChatSession(
		run.plaza.UserID, run.plaza.ID, agent.ID, nil,
		string(agent.Provider), agent.Model, agent.PersonaType.String(), agent.Temperature,
		tokens.Prompt, tokens.Completion, tokens.Total, meta.ProcessingTimeMs, 0,
	)
	if err := uc.usage.RecordSessionUsage(recordCtx, session); err != nil {
		log.Printf("ERROR: failed to record plaza guest usage: %v", err)
		return
	}
	msg.AISessionID = &session.ID
	if err := uc.messageRepo.Update(recordCtx, msg); err != nil {
		log.Printf("WARN: failed to link plaza guest message to session: %v", err)
	}
}

// recordDirectorUsage は「次の話し手」判断のトークン使用量を記録する
func (uc *ConversationUsecase) recordDirectorUsage(ctx context.Context, userID uuid.UUID, tu *external.PlazaTokenUsage) {
	if tu == nil {
		return
	}
	provider, model := tu.Provider, tu.Model
	if provider == "" || model == "" {
		provider, model = directorFallbackProvider, directorFallbackModel
	}
	uc.recordAuxiliary(ctx, userID, provider, model, tu.Prompt, tu.Completion)
}

// recordAuxiliary はセッション行を持たない司会系の使用量を月次集計に加算する
func (uc *ConversationUsecase) recordAuxiliary(ctx context.Context, userID uuid.UUID, provider, model string, prompt, completion int) {
	if prompt+completion == 0 {
		return
	}
	err := uc.usage.RecordAuxiliaryUsage(context.WithoutCancel(ctx), usage.AuxiliaryUsageInput{
		UserID:     userID,
		Provider:   provider,
		Model:      model,
		Prompt:     int64(prompt),
		Completion: int64(completion),
	})
	if err != nil {
		log.Printf("ERROR: failed to record plaza auxiliary usage: %v", err)
	}
}
