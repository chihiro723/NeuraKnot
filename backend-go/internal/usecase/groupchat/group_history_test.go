package groupchat

import (
	"testing"

	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestToGroupConversationMessage_OtherAgentIsUserWithLabel(t *testing.T) {
	me := uuid.New()
	other := uuid.New()

	msg := &groupchat.GroupMessage{
		SenderType: groupchat.SenderTypeAI,
		SenderID:   other,
		SenderName: "竈門炭治郎",
		Content:    "こんにちは！俺は竈門炭治郎です。",
	}

	conv := ToGroupConversationMessage(msg, me)
	assert.Equal(t, "user", conv.Role)
	assert.Contains(t, conv.Content, "竈門炭治郎")
	assert.Contains(t, conv.Content, OtherAIParticipantLabel)
	assert.Contains(t, conv.Content, "こんにちは")
}

func TestToGroupConversationMessage_OwnPastReplyIsAssistant(t *testing.T) {
	me := uuid.New()

	msg := &groupchat.GroupMessage{
		SenderType: groupchat.SenderTypeAI,
		SenderID:   me,
		SenderName: "校閲者",
		Content:    "以前の私の発言",
	}

	conv := ToGroupConversationMessage(msg, me)
	assert.Equal(t, "assistant", conv.Role)
	assert.Equal(t, "以前の私の発言", conv.Content)
}

func TestToGroupConversationMessage_FacilitatorIsUserWithLabel(t *testing.T) {
	msg := &groupchat.GroupMessage{
		SenderType: groupchat.SenderTypeFacilitator,
		Content:    "さあ、今日のお題はこちら！",
	}

	conv := ToGroupConversationMessage(msg, uuid.New())
	assert.Equal(t, "user", conv.Role)
	assert.Contains(t, conv.Content, "【"+groupchat.FacilitatorDisplayName+"】")
	assert.Contains(t, conv.Content, "今日のお題")
}

func TestToGroupConversationMessage_NilViewerTreatsAllAIAsOthers(t *testing.T) {
	msg := &groupchat.GroupMessage{
		SenderType: groupchat.SenderTypeAI,
		SenderID:   uuid.New(),
		SenderName: "ゲスト",
		Content:    "発言",
	}

	conv := ToGroupConversationMessage(msg, uuid.Nil)
	assert.Equal(t, "user", conv.Role)
	assert.Contains(t, conv.Content, OtherAIParticipantLabel)
}

func TestToGroupConversationMessage_HumanUser(t *testing.T) {
	userID := uuid.New()
	msg := &groupchat.GroupMessage{
		SenderType: groupchat.SenderTypeUser,
		SenderID:   userID,
		SenderName: "ちひろ",
		Content:    "もっと簡潔に",
	}

	conv := ToGroupConversationMessage(msg, uuid.New())
	require.Equal(t, "user", conv.Role)
	assert.Contains(t, conv.Content, "ちひろ")
	assert.Contains(t, conv.Content, "もっと簡潔に")
}
