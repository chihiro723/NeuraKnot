-- 広場の「新しい話題」の区切り
-- 過去ログは消さずに残し、区切り以降の発言だけを司会・ゲストの会話履歴に使う
CREATE TABLE plaza_topic_breaks (
    id UUID PRIMARY KEY,
    group_chat_id UUID NOT NULL REFERENCES group_chats(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_plaza_topic_breaks_chat_created
    ON plaza_topic_breaks (group_chat_id, created_at DESC);

COMMENT ON TABLE plaza_topic_breaks IS '広場の話題の区切り（これより前の発言は AI に見せない）';
