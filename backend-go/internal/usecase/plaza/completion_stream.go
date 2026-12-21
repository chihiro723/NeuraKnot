package plaza

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"backend-go/internal/infrastructure/external"
)

// ErrEmptyReply は LLM が空の応答を返したとき
var ErrEmptyReply = errors.New("empty reply")

// completionResult はストリーミング完了後の本文とメタデータ
type completionResult struct {
	Content  string
	Metadata external.AIMetadata
}

// streamCompletion は ChatStream を最後まで読み、テキスト差分ごとに onDelta を呼ぶ。
// 広場の発言はツールを使わないため、tool_* イベントは無視する。
func streamCompletion(
	ctx context.Context,
	client ConversationAIClient,
	req external.ChatRequest,
	onDelta func(string),
) (*completionResult, error) {
	events, errs := client.ChatStream(ctx, req)

	var content strings.Builder
	var metadata external.AIMetadata
	for {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case event, ok := <-events:
			if !ok {
				return finishCompletion(content.String(), metadata, errs)
			}
			if event.Type == "error" {
				return nil, fmt.Errorf("ai stream error: %s", event.Message)
			}
			if event.Content != "" {
				content.WriteString(event.Content)
				onDelta(event.Content)
			}
			if event.Metadata != nil {
				metadata = *event.Metadata
			}
		}
	}
}

// finishCompletion はイベントチャネル終了後にエラーチャネルを確認して結果を確定する
func finishCompletion(content string, metadata external.AIMetadata, errs <-chan error) (*completionResult, error) {
	if err, ok := <-errs; ok && err != nil {
		return nil, fmt.Errorf("ai stream: %w", err)
	}
	trimmed := strings.TrimSpace(content)
	if trimmed == "" {
		return nil, ErrEmptyReply
	}
	return &completionResult{Content: trimmed, Metadata: metadata}, nil
}
