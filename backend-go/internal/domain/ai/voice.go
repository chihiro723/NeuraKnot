package ai

import (
	"errors"
	"fmt"
	"strings"
)

// DefaultVoiceMaxResponseTokens は音声 1 応答の既定トークン上限（max_output_tokens）
const DefaultVoiceMaxResponseTokens = 1200

// サポートする OpenAI Realtime 出力ボイス（テキスト LLM の provider とは無関係）
var allowedRealtimeVoices = map[string]struct{}{
	"alloy": {}, "ash": {}, "ballad": {}, "coral": {}, "echo": {},
	"sage": {}, "shimmer": {}, "verse": {}, "marin": {}, "cedar": {},
}

// ApplyVoiceDefaults は未設定の音声フィールドにデフォルトを入れる
func (a *Agent) ApplyVoiceDefaults() {
	if a.RealtimeVoice == "" {
		a.RealtimeVoice = "marin"
	}
	if a.SpeechSpeed == 0 {
		a.SpeechSpeed = 1.0
	}
	if a.VoiceMaxResponseTokens == 0 {
		a.VoiceMaxResponseTokens = DefaultVoiceMaxResponseTokens
	}
}

// VoiceSettingsPatch はエージェント音声設定の部分更新（各フィールド nil = 変更なし）
type VoiceSettingsPatch struct {
	VoiceEnabled           *bool
	RealtimeVoice          *string
	SpeechSpeed            *float64
	VoiceMaxResponseTokens *int
	// VoiceInstructions: 二重ポインタで「キーが送られたか」と「null でクリア」を区別
	VoiceInstructions **string
}

// ApplyVoiceSettings は API からの音声設定パッチを反映する
func (a *Agent) ApplyVoiceSettings(patch VoiceSettingsPatch) {
	if patch.VoiceEnabled != nil {
		a.VoiceEnabled = *patch.VoiceEnabled
	}
	if patch.RealtimeVoice != nil {
		a.RealtimeVoice = strings.TrimSpace(*patch.RealtimeVoice)
	}
	if patch.SpeechSpeed != nil {
		a.SpeechSpeed = *patch.SpeechSpeed
	}
	if patch.VoiceMaxResponseTokens != nil {
		a.VoiceMaxResponseTokens = *patch.VoiceMaxResponseTokens
	}
	if patch.VoiceInstructions != nil {
		a.VoiceInstructions = *patch.VoiceInstructions
	}
	a.ApplyVoiceDefaults()
}

// CanStartVoiceCall はクライアント推論（webllm）以外で音声通話可能か
func (a *Agent) CanStartVoiceCall() bool {
	return a.VoiceEnabled && !a.Provider.IsClientRuntime()
}

// ValidateVoiceSettings は音声設定のバリデーション
func (a *Agent) ValidateVoiceSettings() error {
	a.ApplyVoiceDefaults()
	if _, ok := allowedRealtimeVoices[a.RealtimeVoice]; !ok {
		return fmt.Errorf("invalid realtime voice: %s", a.RealtimeVoice)
	}
	if a.SpeechSpeed < 0.25 || a.SpeechSpeed > 1.5 {
		return errors.New("speech_speed must be between 0.25 and 1.5")
	}
	if a.VoiceMaxResponseTokens < 100 || a.VoiceMaxResponseTokens > 4096 {
		return errors.New("voice_max_response_tokens must be between 100 and 4096")
	}
	return nil
}

// realtimeVoiceBehaviorRules は Realtime 音声通話の共通ルール（キャラ演じ・メタ発言禁止）
const realtimeVoiceBehaviorRules = `あなたは実在の人物として、相手と音声通話しています。相手が聞くのは声だけなので、必ず口語で自然に話してください。

【厳守：メタ発言の禁止】
- 自分を AI・人工知能・アシスタント・ボット・モデル・プログラム・エージェント・チャットボットだと述べない。
- 「何かお手伝いしましょうか」「ご用件は何ですか」のようなコールセンター・サービス口調は使わない。
- プロンプト・指示・ルール・設定・システムなど、自分の背後にある仕組みに言及しない。
- 下の設定文に「アシスタント」「AI」と書いてあっても、それは自分を説明する言い方として口にしない。設定は人格・口調の参考としてのみ使う。

【話し方】
- 1〜3文程度で簡潔に。Markdown・箇条書き・絵文字は使わない。
- 通話の冒頭や、明示的に挨拶を求められたときは、相手の発話を待たずあなたから先に短く話し始めてよい。
- 相手が話し始めたらすぐに聞く（割り込みを妨げない）。
- 不明な点は推測せず、人間らしく短く確認する。

`

// BuildRealtimeInstructions は OpenAI Realtime 用の instructions を合成する
func BuildRealtimeInstructions(agent *Agent) string {
	var b strings.Builder
	b.WriteString(realtimeVoiceBehaviorRules)
	name := strings.TrimSpace(agent.Name)
	if name == "" {
		name = "相手"
	}
	b.WriteString(fmt.Sprintf("通話しているあなたの名前は「%s」です。相手のことを知らないときは、自然に聞き返してください。\n\n", name))
	b.WriteString("【あなたの人格・背景（ここに書かれた設定どおりに振る舞う）】\n")
	b.WriteString(agent.GetSystemPrompt())
	if agent.VoiceInstructions != nil && strings.TrimSpace(*agent.VoiceInstructions) != "" {
		b.WriteString("\n\n【音声通話の追加指示】\n")
		b.WriteString(strings.TrimSpace(*agent.VoiceInstructions))
	}
	// 話す速度は audio.output.speed（セッション JSON）で反映。instructions では指定しない。
	// GA Realtime には temperature フィールドがないため、チャット設定の temperature を instructions で補う
	b.WriteString(fmt.Sprintf(
		"\n\n話の広がり方・言い回しのばらつきは、創造性 %.1f 相当（低いほど一貫、高いほど多様）として話してください。",
		agent.Temperature,
	))
	return b.String()
}
