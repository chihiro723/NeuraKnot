package groupchat

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
)

// PlazaMode は広場の会話モード（司会の進め方と話し手の選び方が変わる）
type PlazaMode string

const (
	PlazaModeCasual     PlazaMode = "casual"     // 雑談
	PlazaModeDebate     PlazaMode = "debate"     // 討論
	PlazaModeBrainstorm PlazaMode = "brainstorm" // ブレスト
	PlazaModeConsult    PlazaMode = "consult"    // 相談会
)

// FacilitatorPresence は司会の出しゃばり度
type FacilitatorPresence string

const (
	PresenceLow    FacilitatorPresence = "low"
	PresenceNormal FacilitatorPresence = "normal"
	PresenceHigh   FacilitatorPresence = "high"
)

// PlazaTempo は発言と発言の間隔
type PlazaTempo string

const (
	TempoRelaxed PlazaTempo = "relaxed"
	TempoNormal  PlazaTempo = "normal"
	TempoFast    PlazaTempo = "fast"
)

// SpeechLength は発言の長さの目安
type SpeechLength string

const (
	LengthShort   SpeechLength = "short"
	LengthNatural SpeechLength = "natural"
	LengthLong    SpeechLength = "long"
)

// FacilitatorPersona は司会のキャラクター
type FacilitatorPersona string

const (
	PersonaEntertainer FacilitatorPersona = "entertainer" // 芸人系ハイテンション
	PersonaRadio       FacilitatorPersona = "radio"       // 落ち着いたラジオ DJ
	PersonaStrict      FacilitatorPersona = "strict"      // 厳しめの進行役
)

// UserInvolvement はユーザーへの振り頻度
type UserInvolvement string

const (
	InvolvementWatch     UserInvolvement = "watch"
	InvolvementSometimes UserInvolvement = "sometimes"
	InvolvementOften     UserInvolvement = "often"
)

// PlazaEnergy は盛り上がり度（発言のランダムさとテンション）
type PlazaEnergy string

const (
	EnergyCalm   PlazaEnergy = "calm"
	EnergyNormal PlazaEnergy = "normal"
	EnergyWild   PlazaEnergy = "wild"
)

// PlazaTopicMaxLength はテーマの最大文字数
const PlazaTopicMaxLength = 100

// 自動停止までの発言数の範囲と既定値。最大値は停止ボタンを押し忘れて放置したときの暴走防止も兼ねる
const (
	PlazaAutoStopMinTurns     = 1
	PlazaAutoStopMaxTurns     = 20
	PlazaAutoStopDefaultTurns = 5
)

// ErrInvalidPlazaSettings は設定値が不正
var ErrInvalidPlazaSettings = errors.New("invalid plaza settings")

// PlazaSettings はユーザーが広場の会話を調整する設定
type PlazaSettings struct {
	Mode     PlazaMode
	Presence FacilitatorPresence
	Tempo    PlazaTempo
	Length   SpeechLength
	// AutoStopTurns はこの発言数に達したら会話を自動で止める（司会の発言も数える）
	AutoStopTurns int
	Persona       FacilitatorPersona
	Involvement   UserInvolvement
	Energy        PlazaEnergy
	// Topic は会話のテーマ（空なら自由）
	Topic string
}

// DefaultPlazaSettings は未設定時の既定値（これまでの広場の振る舞いと同じ）
func DefaultPlazaSettings() PlazaSettings {
	return PlazaSettings{
		Mode:          PlazaModeCasual,
		Presence:      PresenceNormal,
		Tempo:         TempoNormal,
		Length:        LengthNatural,
		AutoStopTurns: PlazaAutoStopDefaultTurns,
		Persona:       PersonaEntertainer,
		Involvement:   InvolvementSometimes,
		Energy:        EnergyNormal,
	}
}

var (
	validModes        = []PlazaMode{PlazaModeCasual, PlazaModeDebate, PlazaModeBrainstorm, PlazaModeConsult}
	validPresences    = []FacilitatorPresence{PresenceLow, PresenceNormal, PresenceHigh}
	validTempos       = []PlazaTempo{TempoRelaxed, TempoNormal, TempoFast}
	validLengths      = []SpeechLength{LengthShort, LengthNatural, LengthLong}
	validPersonas     = []FacilitatorPersona{PersonaEntertainer, PersonaRadio, PersonaStrict}
	validInvolvements = []UserInvolvement{InvolvementWatch, InvolvementSometimes, InvolvementOften}
	validEnergies     = []PlazaEnergy{EnergyCalm, EnergyNormal, EnergyWild}
)

func oneOf[T ~string](v T, valid []T) bool {
	for _, x := range valid {
		if v == x {
			return true
		}
	}
	return false
}

// Validate はユーザー入力の設定を検証する（どの項目が不正かをエラーに含める）
func (s PlazaSettings) Validate() error {
	checks := []struct {
		name string
		ok   bool
	}{
		{"mode", oneOf(s.Mode, validModes)},
		{"facilitator_presence", oneOf(s.Presence, validPresences)},
		{"tempo", oneOf(s.Tempo, validTempos)},
		{"speech_length", oneOf(s.Length, validLengths)},
		{"auto_stop_turns", validAutoStopTurns(s.AutoStopTurns)},
		{"facilitator_persona", oneOf(s.Persona, validPersonas)},
		{"user_involvement", oneOf(s.Involvement, validInvolvements)},
		{"energy", oneOf(s.Energy, validEnergies)},
		{"topic", utf8.RuneCountInString(s.Topic) <= PlazaTopicMaxLength},
	}
	for _, c := range checks {
		if !c.ok {
			return fmt.Errorf("%w: %s", ErrInvalidPlazaSettings, c.name)
		}
	}
	return nil
}

// Normalized は保存済みの設定を読み込むときに使う。
// 欠けた項目・将来消えた値は既定値で埋め、古いデータでも会話が動くようにする
func (s PlazaSettings) Normalized() PlazaSettings {
	d := DefaultPlazaSettings()
	s.Mode = pick(s.Mode, validModes, d.Mode)
	s.Presence = pick(s.Presence, validPresences, d.Presence)
	s.Tempo = pick(s.Tempo, validTempos, d.Tempo)
	s.Length = pick(s.Length, validLengths, d.Length)
	if !validAutoStopTurns(s.AutoStopTurns) {
		s.AutoStopTurns = d.AutoStopTurns
	}
	s.Persona = pick(s.Persona, validPersonas, d.Persona)
	s.Involvement = pick(s.Involvement, validInvolvements, d.Involvement)
	s.Energy = pick(s.Energy, validEnergies, d.Energy)
	s.Topic = strings.TrimSpace(s.Topic)
	if utf8.RuneCountInString(s.Topic) > PlazaTopicMaxLength {
		s.Topic = string([]rune(s.Topic)[:PlazaTopicMaxLength])
	}
	return s
}

func validAutoStopTurns(n int) bool {
	return n >= PlazaAutoStopMinTurns && n <= PlazaAutoStopMaxTurns
}

func pick[T ~string](v T, valid []T, fallback T) T {
	if oneOf(v, valid) {
		return v
	}
	return fallback
}

// PlazaSettingsRepository は広場設定の永続化
type PlazaSettingsRepository interface {
	// FindByPlazaID は設定を取得する（未保存なら既定値）
	FindByPlazaID(ctx context.Context, plazaID uuid.UUID) (PlazaSettings, error)
	// Save は設定を保存する
	Save(ctx context.Context, plazaID uuid.UUID, settings PlazaSettings) error
}
