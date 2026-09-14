-- PostgreSQL text columns already support large prompts. The application
-- validation is intentionally unbounded so prompts are never truncated.
ALTER TABLE public.ai_agents
  ALTER COLUMN custom_instructions TYPE text,
  ALTER COLUMN handoff_rules TYPE text;