package http

import (
	"backend-go/internal/domain/ai"
	"backend-go/internal/handler/http/request"
)

func voiceInstructionsPatch(
	instructions *string,
) **string {
	if instructions == nil {
		return nil
	}
	v := instructions
	return &v
}

func applyCreateAgentVoice(agent *ai.Agent, req *request.CreateAgentRequest) bool {
	if !createAgentVoiceTouched(req) {
		return false
	}
	agent.ApplyVoiceSettings(ai.VoiceSettingsPatch{
		VoiceEnabled:           req.VoiceEnabled,
		RealtimeVoice:          req.RealtimeVoice,
		SpeechSpeed:            req.SpeechSpeed,
		VoiceMaxResponseTokens: req.VoiceMaxResponseTokens,
		VoiceInstructions:      voiceInstructionsPatch(req.VoiceInstructions),
	})
	return true
}

func createAgentVoiceTouched(req *request.CreateAgentRequest) bool {
	return req.VoiceEnabled != nil ||
		req.RealtimeVoice != nil ||
		req.SpeechSpeed != nil ||
		req.VoiceMaxResponseTokens != nil ||
		req.VoiceInstructions != nil
}

func applyUpdateAgentVoice(agent *ai.Agent, req *request.UpdateAgentRequest) bool {
	if !updateAgentVoiceTouched(req) {
		return false
	}
	agent.ApplyVoiceSettings(ai.VoiceSettingsPatch{
		VoiceEnabled:           req.VoiceEnabled,
		RealtimeVoice:          req.RealtimeVoice,
		SpeechSpeed:            req.SpeechSpeed,
		VoiceMaxResponseTokens: req.VoiceMaxResponseTokens,
		VoiceInstructions:      voiceInstructionsPatch(req.VoiceInstructions),
	})
	return true
}

func updateAgentVoiceTouched(req *request.UpdateAgentRequest) bool {
	return req.VoiceEnabled != nil ||
		req.RealtimeVoice != nil ||
		req.SpeechSpeed != nil ||
		req.VoiceMaxResponseTokens != nil ||
		req.VoiceInstructions != nil
}