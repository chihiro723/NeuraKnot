-- ユーザーごとの「広場」専用グループチャット
ALTER TABLE group_chats
    ADD COLUMN is_plaza BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX idx_group_chats_user_plaza
    ON group_chats (user_id)
    WHERE is_plaza = true;