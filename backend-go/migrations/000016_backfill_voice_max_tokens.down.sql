UPDATE ai_agents
SET voice_max_response_tokens = 600,
    updated_at = NOW()
WHERE voice_max_response_tokens = 1200;