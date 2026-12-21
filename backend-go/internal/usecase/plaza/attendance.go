package plaza

import (
	"context"
	"fmt"

	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
)

// orderByAttendance は「オンライン左・オフライン右」になるよう表示順を再採番する。
// 各ブロック内は現在の相対順を保つので、トグルしたメンバーは移動先ブロックの
// 現在位置に応じた場所に入り、他メンバーの並びは変わらない。
// 引数の members は display_order 昇順であること。戻り値は並び替え後のスライス。
func orderByAttendance(members []*groupchat.GroupMember) []*groupchat.GroupMember {
	ordered := make([]*groupchat.GroupMember, 0, len(members))
	for _, m := range members {
		if m.IsOnline {
			ordered = append(ordered, m)
		}
	}
	for _, m := range members {
		if !m.IsOnline {
			ordered = append(ordered, m)
		}
	}
	return ordered
}

// changedOrders は再採番後の display_order のうち、現在値と異なるものだけを返す
func changedOrders(ordered []*groupchat.GroupMember) map[uuid.UUID]int {
	orders := make(map[uuid.UUID]int)
	for i, m := range ordered {
		if m.DisplayOrder != i {
			orders[m.ID] = i
		}
	}
	return orders
}

func applyOrders(ordered []*groupchat.GroupMember) {
	for i, m := range ordered {
		m.DisplayOrder = i
	}
}

// ToggleMemberAttendance は広場メンバーの出席状態を反転し、並び順を正規化して全メンバーを返す
func (uc *Usecase) ToggleMemberAttendance(ctx context.Context, userID, memberID uuid.UUID) ([]*groupchat.GroupMember, error) {
	gc, err := uc.groupChatRepo.FindPlazaByUserID(ctx, userID)
	if err != nil {
		return nil, err
	}

	members, err := uc.memberRepo.FindByGroupChatID(ctx, gc.ID)
	if err != nil {
		return nil, fmt.Errorf("find plaza members: %w", err)
	}

	target := findMember(members, memberID)
	if target == nil {
		return nil, groupchat.ErrPlazaMemberNotFound
	}

	target.ToggleOnline()
	ordered := orderByAttendance(members)
	orders := changedOrders(ordered)
	if err := uc.memberRepo.UpdateAttendance(ctx, target.ID, target.IsOnline, orders); err != nil {
		return nil, fmt.Errorf("update attendance: %w", err)
	}
	applyOrders(ordered)
	return ordered, nil
}

// normalizeAttendanceOrder は同期で追加されたメンバー（オフライン）をオフラインブロックの末尾へ寄せる
func (uc *Usecase) normalizeAttendanceOrder(ctx context.Context, groupChatID uuid.UUID) error {
	members, err := uc.memberRepo.FindByGroupChatID(ctx, groupChatID)
	if err != nil {
		return fmt.Errorf("find plaza members: %w", err)
	}
	orders := changedOrders(orderByAttendance(members))
	if len(orders) == 0 {
		return nil
	}
	if err := uc.memberRepo.UpdateDisplayOrders(ctx, orders); err != nil {
		return fmt.Errorf("normalize plaza order: %w", err)
	}
	return nil
}

func findMember(members []*groupchat.GroupMember, memberID uuid.UUID) *groupchat.GroupMember {
	for _, m := range members {
		if m.ID == memberID {
			return m
		}
	}
	return nil
}
