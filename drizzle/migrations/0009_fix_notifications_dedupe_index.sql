DROP INDEX IF EXISTS public.user_notifications_dedupe_idx;
CREATE UNIQUE INDEX user_notifications_dedupe_idx ON public.user_notifications (recipient_user_id, type, related_entity_id);