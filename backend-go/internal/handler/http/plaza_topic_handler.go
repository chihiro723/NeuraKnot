package http

import (
	"errors"
	"net/http"
	"time"

	"backend-go/internal/domain/groupchat"
	"backend-go/internal/handler/http/response"

	"github.com/gin-gonic/gin"
)

// PlazaTopicBreakResponse は話題の区切り
type PlazaTopicBreakResponse struct {
	ID        string `json:"id"`
	CreatedAt string `json:"created_at"`
}

// PlazaTopicBreaksResponse は GET /plaza/topic-breaks のレスポンス（古い順）
type PlazaTopicBreaksResponse struct {
	TopicBreaks []PlazaTopicBreakResponse `json:"topic_breaks"`
}

func toPlazaTopicBreakResponse(b *groupchat.PlazaTopicBreak) PlazaTopicBreakResponse {
	return PlazaTopicBreakResponse{ID: b.ID.String(), CreatedAt: b.CreatedAt.Format(time.RFC3339Nano)}
}

// ListTopicBreaks は直近の話題の区切りを返す
// @Summary 広場の話題の区切り一覧
// @Description ログ上に「ここから新しい話題」の線を描くための区切り（古い順、直近50件）
// @Tags Plaza
// @Security BearerAuth
// @Success 200 {object} PlazaTopicBreaksResponse
// @Failure 404 {object} response.ErrorResponse
// @Router /api/v1/plaza/topic-breaks [get]
func (h *PlazaHandler) ListTopicBreaks(c *gin.Context) {
	userID, ok := plazaUserID(c)
	if !ok {
		return
	}
	breaks, err := h.topicUC.ListTopicBreaks(c.Request.Context(), userID)
	if err != nil {
		writePlazaTopicError(c, err)
		return
	}
	resp := make([]PlazaTopicBreakResponse, len(breaks))
	for i, b := range breaks {
		resp[i] = toPlazaTopicBreakResponse(b)
	}
	c.JSON(http.StatusOK, PlazaTopicBreaksResponse{TopicBreaks: resp})
}

// StartNewTopic は「新しい話題で始める」の区切りを入れる
// @Summary 広場で新しい話題を始める
// @Description 区切りより前の発言はログに残したまま、司会とゲストには見せないようにする。
// @Description 区切りの後にまだ発言がなければ、新しく作らず直前の区切りを返す
// @Tags Plaza
// @Security BearerAuth
// @Success 201 {object} PlazaTopicBreakResponse
// @Failure 404 {object} response.ErrorResponse
// @Router /api/v1/plaza/topic-breaks [post]
func (h *PlazaHandler) StartNewTopic(c *gin.Context) {
	userID, ok := plazaUserID(c)
	if !ok {
		return
	}
	b, err := h.topicUC.StartNewTopic(c.Request.Context(), userID)
	if err != nil {
		writePlazaTopicError(c, err)
		return
	}
	c.JSON(http.StatusCreated, toPlazaTopicBreakResponse(b))
}

func writePlazaTopicError(c *gin.Context, err error) {
	if errors.Is(err, groupchat.ErrPlazaNotFound) {
		c.JSON(http.StatusNotFound, response.NewNotFoundErrorResponse("Plaza not found"))
		return
	}
	c.JSON(http.StatusInternalServerError, response.NewInternalServerErrorResponse("failed to handle plaza topic"))
}
