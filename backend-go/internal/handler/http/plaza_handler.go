package http

import (
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"

	"backend-go/internal/domain/groupchat"
	"backend-go/internal/handler/http/middleware"
	"backend-go/internal/handler/http/request"
	"backend-go/internal/handler/http/response"
	plazausecase "backend-go/internal/usecase/plaza"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// PlazaHandler は広場 API
type PlazaHandler struct {
	plazaUC        *plazausecase.Usecase
	conversationUC *plazausecase.ConversationUsecase
	settingsUC     *plazausecase.SettingsUsecase
	topicUC        *plazausecase.TopicUsecase
}

// NewPlazaHandler はハンドラーを作成
func NewPlazaHandler(
	plazaUC *plazausecase.Usecase,
	conversationUC *plazausecase.ConversationUsecase,
	settingsUC *plazausecase.SettingsUsecase,
	topicUC *plazausecase.TopicUsecase,
) *PlazaHandler {
	return &PlazaHandler{plazaUC: plazaUC, conversationUC: conversationUC, settingsUC: settingsUC, topicUC: topicUC}
}

// SendMessageStream は広場に発言し、停止されるまで続く会話を SSE で返す
// @Summary 広場に発言（ストリーミング）
// @Description 発言を保存し、司会が1発言ごとにオンラインのゲスト（または司会自身）から次の話し手を決めて、
// @Description クライアントが接続を切る（停止する）まで会話を続ける。
// @Description イベント: user_message_saved, turn_start, turn_chunk, turn_complete, turn_failed, conversation_end, error
// @Tags Plaza
// @Accept json
// @Produce text/event-stream
// @Security BearerAuth
// @Param request body request.SendPlazaMessageRequest true "発言内容"
// @Success 200 "ストリーミング成功"
// @Failure 400 {object} response.ErrorResponse
// @Router /api/v1/plaza/messages/stream [post]
func (h *PlazaHandler) SendMessageStream(c *gin.Context) {
	userID, ok := plazaUserID(c)
	if !ok {
		return
	}

	var req request.SendPlazaMessageRequest
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Content) == "" {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("content is required"))
		return
	}

	flusher, ok := c.Writer.(http.Flusher)
	if !ok {
		c.JSON(http.StatusInternalServerError, response.NewInternalServerErrorResponse("streaming not supported"))
		return
	}

	c.Header("Content-Type", "text/event-stream")
	c.Header("Cache-Control", "no-cache")
	c.Header("Connection", "keep-alive")
	c.Header("X-Accel-Buffering", "no")

	events := make(chan plazausecase.StreamEvent, 32)
	input := plazausecase.SendMessageInput{UserID: userID, Content: req.Content}
	go func() {
		if err := h.conversationUC.SendMessageStream(c.Request.Context(), input, events); err != nil {
			log.Printf("ERROR: plaza conversation stream: %v", err)
		}
	}()

	for event := range events {
		fmt.Fprintf(c.Writer, "event: %s\ndata: %s\n\n", event.Event, event.ToJSON())
		flusher.Flush()
	}
}

// PlazaResponse は GET /plaza のレスポンス
type PlazaResponse struct {
	Plaza *response.GroupChatResponse `json:"plaza"`
}

// GetPlaza はユーザーの広場を取得または作成する
// @Summary 広場を取得（未作成なら作成・メンバー同期）
// @Tags Plaza
// @Security BearerAuth
// @Success 200 {object} PlazaResponse
// @Router /api/v1/plaza [get]
func (h *PlazaHandler) GetPlaza(c *gin.Context) {
	userID, ok := plazaUserID(c)
	if !ok {
		return
	}

	result, err := h.plazaUC.GetOrCreatePlaza(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, response.NewErrorResponse(err, http.StatusInternalServerError))
		return
	}

	var plazaResp *response.GroupChatResponse
	if result.Plaza != nil {
		plazaResp = response.ToGroupChatResponse(result.Plaza)
	}
	c.JSON(http.StatusOK, PlazaResponse{Plaza: plazaResp})
}

// PlazaMembersResponse は出席トグル後の広場メンバー一覧（オンライン左・オフライン右の順）
type PlazaMembersResponse struct {
	Members []*response.GroupMemberResponse `json:"members"`
}

// ToggleMemberAttendance は広場メンバーのオンライン/オフラインを切り替える
// @Summary 広場メンバーの出席状態を切り替え
// @Description 出席状態を反転し、オンライン左・オフライン右になるよう表示順を再採番する
// @Tags Plaza
// @Security BearerAuth
// @Param memberId path string true "広場メンバーID（group_chat_members.id）"
// @Success 200 {object} PlazaMembersResponse
// @Failure 404 {object} response.ErrorResponse
// @Router /api/v1/plaza/members/{memberId}/attendance [patch]
func (h *PlazaHandler) ToggleMemberAttendance(c *gin.Context) {
	userID, ok := plazaUserID(c)
	if !ok {
		return
	}

	memberID, err := uuid.Parse(c.Param("memberId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("Invalid member ID"))
		return
	}

	members, err := h.plazaUC.ToggleMemberAttendance(c.Request.Context(), userID, memberID)
	if err != nil {
		if errors.Is(err, groupchat.ErrPlazaNotFound) || errors.Is(err, groupchat.ErrPlazaMemberNotFound) {
			c.JSON(http.StatusNotFound, response.NewNotFoundErrorResponse("Plaza member not found"))
			return
		}
		c.JSON(http.StatusInternalServerError, response.NewErrorResponse(err, http.StatusInternalServerError))
		return
	}

	resp := make([]*response.GroupMemberResponse, len(members))
	for i, m := range members {
		resp[i] = response.ToGroupMemberResponse(m)
	}
	c.JSON(http.StatusOK, PlazaMembersResponse{Members: resp})
}

// plazaUserID は認証ユーザーIDを取り出す。失敗時はレスポンスを書き込み false を返す
func plazaUserID(c *gin.Context) (uuid.UUID, bool) {
	user, exists := middleware.GetUserFromContext(c)
	if !exists {
		c.JSON(http.StatusUnauthorized, response.NewUnauthorizedErrorResponse("User not found in context"))
		return uuid.Nil, false
	}
	userID, err := uuid.Parse(string(user.ID))
	if err != nil {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("Invalid user ID"))
		return uuid.Nil, false
	}
	return userID, true
}
