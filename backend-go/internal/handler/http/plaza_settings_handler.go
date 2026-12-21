package http

import (
	"errors"
	"net/http"

	"backend-go/internal/domain/groupchat"
	"backend-go/internal/handler/http/request"
	"backend-go/internal/handler/http/response"

	"github.com/gin-gonic/gin"
)

// PlazaSettingsResponse は広場の会話設定
type PlazaSettingsResponse struct {
	Mode                string `json:"mode"`
	FacilitatorPresence string `json:"facilitator_presence"`
	Tempo               string `json:"tempo"`
	SpeechLength        string `json:"speech_length"`
	AutoStopTurns       int    `json:"auto_stop_turns"`
	FacilitatorPersona  string `json:"facilitator_persona"`
	UserInvolvement     string `json:"user_involvement"`
	Energy              string `json:"energy"`
	Topic               string `json:"topic"`
}

func toPlazaSettingsResponse(s groupchat.PlazaSettings) PlazaSettingsResponse {
	return PlazaSettingsResponse{
		Mode: string(s.Mode), FacilitatorPresence: string(s.Presence), Tempo: string(s.Tempo),
		SpeechLength: string(s.Length), AutoStopTurns: s.AutoStopTurns, FacilitatorPersona: string(s.Persona),
		UserInvolvement: string(s.Involvement), Energy: string(s.Energy), Topic: s.Topic,
	}
}

func plazaSettingsFromRequest(r request.UpdatePlazaSettingsRequest) groupchat.PlazaSettings {
	return groupchat.PlazaSettings{
		Mode:          groupchat.PlazaMode(r.Mode),
		Presence:      groupchat.FacilitatorPresence(r.FacilitatorPresence),
		Tempo:         groupchat.PlazaTempo(r.Tempo),
		Length:        groupchat.SpeechLength(r.SpeechLength),
		AutoStopTurns: r.AutoStopTurns,
		Persona:       groupchat.FacilitatorPersona(r.FacilitatorPersona),
		Involvement:   groupchat.UserInvolvement(r.UserInvolvement),
		Energy:        groupchat.PlazaEnergy(r.Energy),
		Topic:         r.Topic,
	}
}

// GetSettings は広場の会話設定を返す
// @Summary 広場の会話設定を取得
// @Tags Plaza
// @Security BearerAuth
// @Success 200 {object} PlazaSettingsResponse
// @Failure 404 {object} response.ErrorResponse
// @Router /api/v1/plaza/settings [get]
func (h *PlazaHandler) GetSettings(c *gin.Context) {
	userID, ok := plazaUserID(c)
	if !ok {
		return
	}
	settings, err := h.settingsUC.GetSettings(c.Request.Context(), userID)
	if err != nil {
		writePlazaSettingsError(c, err)
		return
	}
	c.JSON(http.StatusOK, toPlazaSettingsResponse(settings))
}

// UpdateSettings は広場の会話設定を更新する（会話中でも次の発言から反映）
// @Summary 広場の会話設定を更新
// @Tags Plaza
// @Accept json
// @Produce json
// @Security BearerAuth
// @Param request body request.UpdatePlazaSettingsRequest true "会話設定（全項目）"
// @Success 200 {object} PlazaSettingsResponse
// @Failure 400 {object} response.ErrorResponse
// @Failure 404 {object} response.ErrorResponse
// @Router /api/v1/plaza/settings [put]
func (h *PlazaHandler) UpdateSettings(c *gin.Context) {
	userID, ok := plazaUserID(c)
	if !ok {
		return
	}
	var req request.UpdatePlazaSettingsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse("invalid plaza settings"))
		return
	}
	settings, err := h.settingsUC.UpdateSettings(c.Request.Context(), userID, plazaSettingsFromRequest(req))
	if err != nil {
		writePlazaSettingsError(c, err)
		return
	}
	c.JSON(http.StatusOK, toPlazaSettingsResponse(settings))
}

func writePlazaSettingsError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, groupchat.ErrInvalidPlazaSettings):
		c.JSON(http.StatusBadRequest, response.NewValidationErrorResponse(err.Error()))
	case errors.Is(err, groupchat.ErrPlazaNotFound):
		c.JSON(http.StatusNotFound, response.NewNotFoundErrorResponse("Plaza not found"))
	default:
		c.JSON(http.StatusInternalServerError, response.NewInternalServerErrorResponse("failed to handle plaza settings"))
	}
}
