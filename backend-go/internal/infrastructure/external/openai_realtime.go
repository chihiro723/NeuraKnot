package external

import (
	"bytes"
	"context"
	"crypto/tls"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"strings"
	"time"
)

const openAIRealtimeCallsURL = "https://api.openai.com/v1/realtime/calls"

// RealtimeTurnDetection は音声入力のターン検出（VAD）設定
type RealtimeTurnDetection struct {
	Type              string   `json:"type"`
	CreateResponse    *bool    `json:"create_response,omitempty"`
	InterruptResponse *bool    `json:"interrupt_response,omitempty"`
	SilenceDurationMs *int     `json:"silence_duration_ms,omitempty"`
	PrefixPaddingMs   *int     `json:"prefix_padding_ms,omitempty"`
	Threshold         *float64 `json:"threshold,omitempty"`
}

// RealtimeAudioInput は WebRTC では format を SDP に任せ、turn_detection のみ指定する
type RealtimeAudioInput struct {
	TurnDetection *RealtimeTurnDetection `json:"turn_detection,omitempty"`
}

// RealtimeAudioOutput は出力音声（voice + speed 0.25〜1.5）
type RealtimeAudioOutput struct {
	Voice string  `json:"voice"`
	Speed float64 `json:"speed"`
}

// RealtimeAudioConfig は入出力音声設定
type RealtimeAudioConfig struct {
	Input  *RealtimeAudioInput `json:"input,omitempty"`
	Output RealtimeAudioOutput `json:"output"`
}

// NewDefaultServerVADTurnDetection は発話終了後に自動応答する既定 VAD
func NewDefaultServerVADTurnDetection() *RealtimeTurnDetection {
	createResponse, interruptResponse := true, true
	// 短い無音で途切れにくくし、閾値を少し上げて誤検知による割り込みを抑える
	silenceMs, prefixMs := 900, 400
	threshold := 0.55
	return &RealtimeTurnDetection{
		Type:              "server_vad",
		CreateResponse:    &createResponse,
		InterruptResponse: &interruptResponse,
		SilenceDurationMs: &silenceMs,
		PrefixPaddingMs:   &prefixMs,
		Threshold:         &threshold,
	}
}

// RealtimeSessionConfig は OpenAI Realtime WebRTC セッション設定（GA スキーマ）
type RealtimeSessionConfig struct {
	Type         string  `json:"type"`
	Model        string  `json:"model"`
	Instructions string `json:"instructions,omitempty"`
	// max_output_tokens: 正の整数（DB の voice_max_response_tokens を反映）
	MaxOutputTokens  int      `json:"max_output_tokens,omitempty"`
	OutputModalities []string `json:"output_modalities,omitempty"`
	Audio            RealtimeAudioConfig `json:"audio"`
}

// OpenAIRealtimeClient は OpenAI Realtime API クライアント
type OpenAIRealtimeClient struct {
	apiKey     string
	httpClient *http.Client
}

// NewOpenAIRealtimeClient はクライアントを作成する
func NewOpenAIRealtimeClient(apiKey string) *OpenAIRealtimeClient {
	// HTTP/2 だと multipart ボディが欠落し OpenAI 側で SDP EOF になることがあるため HTTP/1.1 を強制
	transport := &http.Transport{
		TLSNextProto: map[string]func(string, *tls.Conn) http.RoundTripper{},
	}
	return &OpenAIRealtimeClient{
		apiKey: apiKey,
		httpClient: &http.Client{
			Timeout:   45 * time.Second,
			Transport: transport,
		},
	}
}

// CreateWebRTCCall は SDP オファーとセッション設定で Realtime 通話を開始し、SDP アンサーを返す
func (c *OpenAIRealtimeClient) CreateWebRTCCall(
	ctx context.Context,
	sdpOffer string,
	session RealtimeSessionConfig,
	safetyIdentifier string,
) (answerSDP string, status int, err error) {
	if c.apiKey == "" {
		return "", http.StatusServiceUnavailable, fmt.Errorf("OPENAI_API_KEY is not configured")
	}
	sdpOffer = strings.TrimSpace(sdpOffer)
	if sdpOffer == "" {
		return "", http.StatusBadRequest, fmt.Errorf("SDP offer is required")
	}
	sdpOffer = normalizeSDPNewlines(sdpOffer)

	session.Type = "realtime"
	sessionJSON, err := json.Marshal(session)
	if err != nil {
		return "", http.StatusInternalServerError, fmt.Errorf("marshal session: %w", err)
	}

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	// デフォルト boundary は SDP 本文と衝突し、multipart が途中で切れて SDP EOF になることがある
	writer.SetBoundary(newRealtimeMultipartBoundary())
	// requests の files=(None, bytes, content_type) 相当（WriteField だと SDP が空扱いになるケースあり）
	if err = writeMultipartBytesPart(writer, "sdp", "application/sdp", []byte(sdpOffer)); err != nil {
		return "", http.StatusInternalServerError, err
	}
	if err = writeMultipartBytesPart(writer, "session", "application/json", sessionJSON); err != nil {
		return "", http.StatusInternalServerError, err
	}
	if err = writer.Close(); err != nil {
		return "", http.StatusInternalServerError, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, openAIRealtimeCallsURL, bytes.NewReader(body.Bytes()))
	if err != nil {
		return "", http.StatusInternalServerError, err
	}
	req.Header.Set("Authorization", "Bearer "+c.apiKey)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	req.Header.Set("Accept", "application/sdp")
	if safetyIdentifier != "" {
		req.Header.Set("OpenAI-Safety-Identifier", safetyIdentifier)
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", http.StatusBadGateway, fmt.Errorf("openai realtime request failed: %w", err)
	}
	defer resp.Body.Close()

	answerBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", http.StatusBadGateway, fmt.Errorf("read openai response: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", resp.StatusCode, fmt.Errorf("openai realtime error (status %d): %s", resp.StatusCode, strings.TrimSpace(string(answerBytes)))
	}

	return string(answerBytes), resp.StatusCode, nil
}

// writeMultipartBytesPart は Python requests files=(None, data, content_type) と同じ並び
func writeMultipartBytesPart(
	writer *multipart.Writer,
	name, contentType string,
	data []byte,
) error {
	if len(data) == 0 {
		return fmt.Errorf("multipart part %q is empty", name)
	}
	hdr := make(textproto.MIMEHeader)
	// filename を付けない（None 相当）。name のみ + Content-Type
	hdr.Set("Content-Disposition", fmt.Sprintf(`form-data; name="%s"`, name))
	hdr.Set("Content-Type", contentType)
	part, err := writer.CreatePart(hdr)
	if err != nil {
		return err
	}
	n, err := part.Write(data)
	if err != nil {
		return err
	}
	if n != len(data) {
		return fmt.Errorf("multipart part %q: short write", name)
	}
	return nil
}

func newRealtimeMultipartBoundary() string {
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		return "nrk-realtime-boundary-fallback-7mK9xQ2pL5nR8wT"
	}
	return "nrk-realtime-boundary-" + hex.EncodeToString(buf)
}

func normalizeSDPNewlines(sdp string) string {
	sdp = strings.ReplaceAll(sdp, "\r\n", "\n")
	sdp = strings.ReplaceAll(sdp, "\r", "\n")
	sdp = strings.ReplaceAll(sdp, "\n", "\r\n")
	if !strings.HasSuffix(sdp, "\r\n") {
		sdp += "\r\n"
	}
	return sdp
}