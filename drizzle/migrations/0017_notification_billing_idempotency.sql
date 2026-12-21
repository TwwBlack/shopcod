-- One billing event is retained once per provider event.
CREATE UNIQUE INDEX IF NOT EXISTS billing_events_provider_event_external_idx
  ON public.billing_events (provider, event_type, external_id)
  WHERE external_id IS NOT NULL;

-- Explicitly key expired-period notices by the subscription period.
COMMENT ON TABLE public.user_notifications IS
  'Dedupe client/server notifications through related_entity_id; period keys prevent repeated plan-expiration notices.';
