ALTER TABLE ai_agents DROP CONSTRAINT IF EXISTS ai_agents_voice_max_response_tokens_check;
ALTER TABLE ai_agents DROP CONSTRAINT IF EXISTS ai_agents_speech_speed_check;

ALTER TABLE ai_agents
    DROP COLUMN IF EXISTS voice_instructions,
    DROP COLUMN IF EXISTS voice_max_response_tokens,
    DROP COLUMN IF EXISTS voice_temperature,
    DROP COLUMN IF EXISTS speech_speed,
    DROP COLUMN IF EXISTS realtime_voice,
    DROP COLUMN IF EXISTS voice_enabled;