ALTER TABLE ai_agents
    ADD COLUMN voice_enabled BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN realtime_voice VARCHAR(32) NOT NULL DEFAULT 'marin',
    ADD COLUMN speech_speed REAL NOT NULL DEFAULT 1.0,
    ADD COLUMN voice_temperature REAL,
    ADD COLUMN voice_max_response_tokens INTEGER NOT NULL DEFAULT 600,
    ADD COLUMN voice_instructions TEXT;

ALTER TABLE ai_agents
    ADD CONSTRAINT ai_agents_speech_speed_check
        CHECK (speech_speed >= 0.25 AND speech_speed <= 1.5);

ALTER TABLE ai_agents
    ADD CONSTRAINT ai_agents_voice_max_response_tokens_check
        CHECK (voice_max_response_tokens >= 100 AND voice_max_response_tokens <= 4096);