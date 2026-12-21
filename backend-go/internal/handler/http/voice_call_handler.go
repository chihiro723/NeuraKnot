package http

import (
	"errors"
	"io"
	"net/http"
	"strings"

	voiceusecase "backend-go/internal/usecase/voice"
	"backend-go/internal/handler/http/middleware"
	"backend-go/internal/handler/http/response"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// VoiceCallHandler は音声通話 API ハンドラー
type VoiceCallHandler struct {
	voiceUC *voiceusecase.VoiceCallUsecase
}

// NewVoiceCallHandler はハンドラーを作成する
func NewVoiceCallHandler(voiceUC *voiceusecase.VoiceCallUsecase) *VoiceCallHandler {
	return &VoiceCallHandler{voiceUC: voiceUC}
}

// StartWebRTCVoiceCall はブラウザの SDP オファーを OpenAI Realtime に中継する
// @Summary エージェント音声通話（WebRTC SDP シグナリング）
// @Tags AI Agent
// @Accept plain
// @Produce plain
// @Security BearerAuth
// @Param id path string true "Agent ID"
// @Success 200 {string} string "SDP answer"
// @Router /api/v1/ai-agents/{id}/voice-call/webrtc [post]
func (h *VoiceCallHandler) StartWebRTCVoiceCall(c *gin.Context) {
	user, exists := middleware.GetUserFromContext(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, response.NewUnauthorizedErrorResponse("User not found in context"))
		return
	}

	userID, err := uuid.Parse(string(user.ID))
	if err != nil {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("Invalid user ID"))
		return
	}

	agentID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("Invalid agent ID"))
		return
	}

	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("Failed to read SDP offer"))
		return
	}
	sdpOffer := strings.TrimSpace(string(body))
	if sdpOffer == "" {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("SDP offer is required"))
		return
	}
	if !strings.HasPrefix(sdpOffer, "v=0") {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("Invalid SDP offer"))
		return
	}

	// 安定したユーザー識別子（OpenAI 推奨の safety identifier 用）
	safetyID := userID.String()

	answerSDP, err := h.voiceUC.StartWebRTC(c.Request.Context(), userID, agentID, sdpOffer, safetyID)
	if err != nil {
		switch {
		case errors.Is(err, voiceusecase.ErrVoiceCallNotFound):
			c.JSON(http.StatusNotFound, response.NewNotFoundErrorResponse("AI Agent not found"))
		case errors.Is(err, voiceusecase.ErrVoiceCallAccessDeny):
			c.JSON(http.StatusForbidden, response.NewErrorResponse(err, http.StatusForbidden))
		case errors.Is(err, voiceusecase.ErrVoiceCallWebLLM):
			c.JSON(http.StatusForbidden, response.NewErrorResponse(err, http.StatusForbidden))
		case errors.Is(err, voiceusecase.ErrVoiceCallDisabled):
			c.JSON(http.StatusForbidden, response.NewErrorResponse(err, http.StatusForbidden))
		default:
			if strings.Contains(err.Error(), "OPENAI_API_KEY") {
				c.JSON(http.StatusServiceUnavailable, response.NewErrorResponse(err, http.StatusServiceUnavailable))
				return
			}
			c.JSON(http.StatusBadGateway, response.NewErrorResponse(err, http.StatusBadGateway))
		}
		return
	}

	c.Data(http.StatusOK, "application/sdp", []byte(answerSDP))
}