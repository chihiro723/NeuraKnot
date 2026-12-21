package plaza

import (
	"context"
	"errors"
	"fmt"

	"backend-go/internal/domain/ai"
	"backend-go/internal/domain/groupchat"

	"github.com/google/uuid"
)

// AgentLister はユーザーのエージェント一覧（広場メンバー同期用）
type AgentLister interface {
	FindByUserID(ctx context.Context, userID uuid.UUID) ([]*ai.Agent, error)
}

// Usecase は広場（Plaza）のユースケース
type Usecase struct {
	groupChatRepo groupchat.GroupChatRepository
	memberRepo    groupchat.GroupMemberRepository
	agents        AgentLister
}

// NewUsecase は広場ユースケースを作成
func NewUsecase(
	groupChatRepo groupchat.GroupChatRepository,
	memberRepo groupchat.GroupMemberRepository,
	agents AgentLister,
) *Usecase {
	return &Usecase{
		groupChatRepo: groupChatRepo,
		memberRepo:    memberRepo,
		agents:        agents,
	}
}

// GetOrCreateResult は GET /plaza の結果
type GetOrCreateResult struct {
	Plaza *groupchat.GroupChat
}

// GetOrCreatePlaza は広場を取得または作成し、メンバーを全エージェントと同期する
func (uc *Usecase) GetOrCreatePlaza(ctx context.Context, userID uuid.UUID) (*GetOrCreateResult, error) {
	agents, err := uc.agents.FindByUserID(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("find agents: %w", err)
	}
	if len(agents) == 0 {
		return &GetOrCreateResult{Plaza: nil}, nil
	}

	gc, err := uc.groupChatRepo.FindPlazaByUserID(ctx, userID)
	if err != nil {
		if !errors.Is(err, groupchat.ErrPlazaNotFound) {
			return nil, err
		}
		gc, err = groupchat.NewPlazaGroupChat(userID)
		if err != nil {
			return nil, err
		}
		if err := uc.groupChatRepo.Save(ctx, gc); err != nil {
			return nil, fmt.Errorf("save plaza: %w", err)
		}
		for i, agent := range agents {
			if err := uc.addMemberIfMissing(ctx, gc.ID, agent.ID, i); err != nil {
				return nil, err
			}
		}
	} else if err := uc.syncPlazaMembers(ctx, gc.ID, agents); err != nil {
		return nil, err
	}

	members, err := uc.memberRepo.FindByGroupChatID(ctx, gc.ID)
	if err != nil {
		return nil, fmt.Errorf("find plaza members: %w", err)
	}
	gc.Members = members
	return &GetOrCreateResult{Plaza: gc}, nil
}

// OnAgentCreated はエージェント作成後に広場メンバーを同期する
func (uc *Usecase) OnAgentCreated(ctx context.Context, userID, agentID uuid.UUID) error {
	agents, err := uc.agents.FindByUserID(ctx, userID)
	if err != nil {
		return fmt.Errorf("find agents: %w", err)
	}
	if len(agents) == 0 {
		return nil
	}

	gc, err := uc.groupChatRepo.FindPlazaByUserID(ctx, userID)
	if err != nil {
		if !errors.Is(err, groupchat.ErrPlazaNotFound) {
			return err
		}
		gc, err = groupchat.NewPlazaGroupChat(userID)
		if err != nil {
			return err
		}
		if err := uc.groupChatRepo.Save(ctx, gc); err != nil {
			return fmt.Errorf("save plaza: %w", err)
		}
		for i, agent := range agents {
			if err := uc.addMemberIfMissing(ctx, gc.ID, agent.ID, i); err != nil {
				return err
			}
		}
		return nil
	}

	order := len(agents) - 1
	if order < 0 {
		order = 0
	}
	if err := uc.addMemberIfMissing(ctx, gc.ID, agentID, order); err != nil {
		return err
	}
	return uc.normalizeAttendanceOrder(ctx, gc.ID)
}

func (uc *Usecase) syncPlazaMembers(ctx context.Context, groupChatID uuid.UUID, agents []*ai.Agent) error {
	existing, err := uc.memberRepo.FindByGroupChatID(ctx, groupChatID)
	if err != nil {
		return fmt.Errorf("find members: %w", err)
	}
	existingSet := make(map[uuid.UUID]struct{}, len(existing))
	maxOrder := -1
	for _, m := range existing {
		existingSet[m.AIAgentID] = struct{}{}
		if m.DisplayOrder > maxOrder {
			maxOrder = m.DisplayOrder
		}
	}
	nextOrder := maxOrder + 1
	added := false
	for _, agent := range agents {
		if _, ok := existingSet[agent.ID]; ok {
			continue
		}
		if err := uc.addMemberIfMissing(ctx, groupChatID, agent.ID, nextOrder); err != nil {
			return err
		}
		nextOrder++
		added = true
	}
	if !added {
		return nil
	}
	return uc.normalizeAttendanceOrder(ctx, groupChatID)
}

func (uc *Usecase) addMemberIfMissing(ctx context.Context, groupChatID, agentID uuid.UUID, displayOrder int) error {
	exists, err := uc.memberRepo.ExistsByGroupChatAndAgent(ctx, groupChatID, agentID)
	if err != nil {
		return fmt.Errorf("check member: %w", err)
	}
	if exists {
		return nil
	}
	// IsOnline のゼロ値（オフライン）で参加させ、ユーザーが在席バーで呼ぶまで司会の対象にしない
	member, err := groupchat.NewGroupMember(groupChatID, agentID, displayOrder)
	if err != nil {
		return err
	}
	if err := uc.memberRepo.Save(ctx, member); err != nil {
		return fmt.Errorf("save member: %w", err)
	}
	return nil
}
