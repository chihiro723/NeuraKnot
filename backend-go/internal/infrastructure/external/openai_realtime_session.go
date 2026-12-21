package external

import "backend-go/internal/domain/ai"

// NewRealtimeSessionFromAgent はエージェント音声設定を Realtime セッション JSON に反映する
func NewRealtimeSessionFromAgent(agent *ai.Agent, model string) RealtimeSessionConfig {
	agent.ApplyVoiceDefaults()
	return RealtimeSessionConfig{
		Model:            model,
		Instructions:     ai.BuildRealtimeInstructions(agent),
		MaxOutputTokens:  agent.VoiceMaxResponseTokens,
		OutputModalities: []string{"audio"},
		Audio: RealtimeAudioConfig{
			Input: &RealtimeAudioInput{
				TurnDetection: NewDefaultServerVADTurnDetection(),
			},
			Output: RealtimeAudioOutput{
				Voice: agent.RealtimeVoice,
				Speed: agent.SpeechSpeed,
			},
		},
	}
}