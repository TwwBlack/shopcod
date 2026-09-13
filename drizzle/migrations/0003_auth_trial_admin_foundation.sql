-- Account lifecycle fields used by the admin panel and the server-side access gate.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_login_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS blocked_at timestamptz,
  ADD COLUMN IF NOT EXISTS blocked_reason text;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_event_at timestamptz;

UPDATE public.subscriptions
SET trial_started_at = created_at
WHERE trial_started_at IS NULL;

-- Webhook log detail so the owner can investigate "paid but no access" cases.
ALTER TABLE public.billing_events
  ADD COLUMN IF NOT EXISTS processed_at timestamptz,
  ADD COLUMN IF NOT EXISTS plan_code text,
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS billing_period text;

CREATE INDEX IF NOT EXISTS billing_events_created_at_idx ON public.billing_events (created_at DESC);
CREATE INDEX IF NOT EXISTS profiles_email_idx ON public.profiles (lower(email));
