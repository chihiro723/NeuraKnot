-- 広場の会話設定（モード・司会の出しゃばり度・テンポなど）
-- 項目を増やすたびにスキーマを変えずに済むよう JSONB にまとめる。欠けた項目はアプリ側で既定値を使う
ALTER TABLE group_chats
    ADD COLUMN plaza_settings JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN group_chats.plaza_settings IS '広場の会話設定（is_plaza = true の行だけが使う）';
