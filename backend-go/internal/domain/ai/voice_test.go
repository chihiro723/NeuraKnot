package ai

import (
	"strings"
	"testing"

	"github.com/google/uuid"
)

func TestBuildRealtimeInstructions_includesPersona(t *testing.T) {
	agent, err := NewAgent(
		testUserID(),
		"Test",
		PersonaAssistant,
		ProviderAnthropic,
		"claude-sonnet-4",
	)
	if err != nil {
		t.Fatal(err)
	}
	agent.SetSystemPrompt("カスタム指示")

	out := BuildRealtimeInstructions(agent)
	if !strings.Contains(out, "メタ発言の禁止") {
		t.Fatalf("expected anti-meta voice rules, got: %s", out)
	}
	if strings.Contains(out, "AI アシスタント") {
		t.Fatalf("must not frame as AI assistant, got: %s", out)
	}
	if !strings.Contains(out, "カスタム指示") {
		t.Fatalf("expected custom prompt, got: %s", out)
	}
}

func TestCanStartVoiceCall_webllmDisabled(t *testing.T) {
	agent, _ := NewAgent(testUserID(), "L", PersonaAssistant, ProviderWebLLM, "local")
	if agent.CanStartVoiceCall() {
		t.Fatal("webllm should not support voice")
	}
}

func testUserID() uuid.UUID {
	return uuid.MustParse("00000000-0000-0000-0000-000000000001")
}