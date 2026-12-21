package external

import (
	"encoding/json"
	"strings"
	"testing"

	"backend-go/internal/domain/ai"

	"github.com/google/uuid"
)

func TestNewRealtimeSessionFromAgent_reflectsVoiceSettings(t *testing.T) {
	userID := uuid.MustParse("00000000-0000-0000-0000-000000000001")
	agent, err := ai.NewAgent(
		userID,
		"Voice Test",
		ai.PersonaAssistant,
		ai.ProviderOpenAI,
		"gpt-4.1",
	)
	if err != nil {
		t.Fatal(err)
	}
	agent.RealtimeVoice = "cedar"
	agent.SpeechSpeed = 1.35
	agent.VoiceMaxResponseTokens = 1500

	cfg := NewRealtimeSessionFromAgent(agent, "gpt-realtime-2.1-mini")
	if cfg.Audio.Output.Voice != "cedar" {
		t.Fatalf("voice: got %q", cfg.Audio.Output.Voice)
	}
	if cfg.Audio.Output.Speed != 1.35 {
		t.Fatalf("speed: got %v", cfg.Audio.Output.Speed)
	}
	if cfg.MaxOutputTokens != 1500 {
		t.Fatalf("max_output_tokens: got %d", cfg.MaxOutputTokens)
	}

	raw, err := json.Marshal(cfg)
	if err != nil {
		t.Fatal(err)
	}
	body := string(raw)
	for _, want := range []string{
		`"voice":"cedar"`,
		`"speed":1.35`,
		`"max_output_tokens":1500`,
	} {
		if !strings.Contains(body, want) {
			t.Fatalf("session JSON missing %s\n%s", want, body)
		}
	}
}