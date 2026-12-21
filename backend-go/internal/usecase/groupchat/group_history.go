package groupchat

import (
	"fmt"

	"backend-go/internal/domain/groupchat"
	"backend-go/internal/infrastructure/external"

	"github.com/google/uuid"
)

// OtherAIParticipantLabel は他エージェント発言に付く話者ラベルの接尾辞
const OtherAIParticipantLabel = "（AI参加者）"

// ToGroupConversationMessage はグループ会話履歴を、現在の話者視点の API 履歴に変換する。
// currentAgentID が uuid.Nil のときは AI 発言をすべて他者として扱う（司会視点の変換で利用）。
//
// 他エージェントや司会の発言を assistant にすると LLM が自分の過去発言と誤認するため、
// user + 話者ラベルにする。
func ToGroupConversationMessage(msg *groupchat.GroupMessage, currentAgentID uuid.UUID) external.ConversationMessage {
	conv := external.ConversationMessage{
		Content: msg.Content,
		Name:    nil,
	}

	if msg.IsFacilitatorMessage() {
		conv.Role = "user"
		conv.Content = fmt.Sprintf("【%s】\n%s", groupchat.FacilitatorDisplayName, msg.Content)
		return conv
	}

	if msg.IsAIMessage() {
		if currentAgentID != uuid.Nil && msg.SenderID == currentAgentID {
			conv.Role = "assistant"
			return conv
		}
		speaker := msg.SenderName
		if speaker == "" {
			speaker = "他のAI参加者"
		}
		conv.Role = "user"
		conv.Content = fmt.Sprintf("【%s%s】\n%s", speaker, OtherAIParticipantLabel, msg.Content)
		return conv
	}

	conv.Role = "user"
	if msg.SenderName != "" {
		conv.Content = fmt.Sprintf("【%s】\n%s", msg.SenderName, msg.Content)
	}
	return conv
}
