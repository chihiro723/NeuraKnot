-- 司会メッセージは旧スキーマで表現できないため削除してから制約を戻す
DELETE FROM group_messages WHERE sender_type = 'facilitator';

ALTER TABLE group_messages DROP CONSTRAINT IF EXISTS chk_group_messages_sender_id;
ALTER TABLE group_messages ALTER COLUMN sender_id SET NOT NULL;

ALTER TABLE group_messages DROP CONSTRAINT IF EXISTS group_messages_sender_type_check;
ALTER TABLE group_messages
    ADD CONSTRAINT group_messages_sender_type_check
    CHECK (sender_type IN ('user', 'ai'));

ALTER TABLE group_chat_members DROP COLUMN IF EXISTS is_online;
