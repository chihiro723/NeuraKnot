package request

// SendPlazaMessageRequest は広場への発言リクエスト（ゲストは司会が選ぶためメンションは持たない）
type SendPlazaMessageRequest struct {
	Content string `json:"content" binding:"required,max=10000"`
}

// UpdatePlazaSettingsRequest は広場の会話設定の更新（全項目を送る。値の妥当性はドメインで検証する）
type UpdatePlazaSettingsRequest struct {
	Mode                string `json:"mode" binding:"required" example:"casual"`
	FacilitatorPresence string `json:"facilitator_presence" binding:"required" example:"normal"`
	Tempo               string `json:"tempo" binding:"required" example:"normal"`
	SpeechLength        string `json:"speech_length" binding:"required" example:"natural"`
	AutoStopTurns       int    `json:"auto_stop_turns" example:"5"`
	FacilitatorPersona  string `json:"facilitator_persona" binding:"required" example:"entertainer"`
	UserInvolvement     string `json:"user_involvement" binding:"required" example:"sometimes"`
	Energy              string `json:"energy" binding:"required" example:"normal"`
	Topic               string `json:"topic" example:"冬休みの過ごし方"`
}
