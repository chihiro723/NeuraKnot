-- 広場の出席状態（司会がゲストを選ぶ母集団）と司会メッセージの対応

-- 1. 出席状態（新規メンバーはオフラインで参加し、ユーザーが明示的にオンライン化する）
ALTER TABLE group_chat_members
    ADD COLUMN is_online BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN group_chat_members.is_online IS '広場の出席状態（true のメンバーだけが司会のゲスト候補になる）';

-- 2. 司会メッセージ（送信者エンティティを持たないため sender_id は NULL）
ALTER TABLE group_messages DROP CONSTRAINT IF EXISTS group_messages_sender_type_check;
ALTER TABLE group_messages
    ADD CONSTRAINT group_messages_sender_type_check
    CHECK (sender_type IN ('user', 'ai', 'facilitator'));

ALTER TABLE group_messages ALTER COLUMN sender_id DROP NOT NULL;
ALTER TABLE group_messages
    ADD CONSTRAINT chk_group_messages_sender_id
    CHECK (
        (sender_type = 'facilitator' AND sender_id IS NULL)
        OR (sender_type <> 'facilitator' AND sender_id IS NOT NULL)
    );

COMMENT ON COLUMN group_messages.sender_type IS '送信者タイプ（user / ai / facilitator: 広場の司会）';
