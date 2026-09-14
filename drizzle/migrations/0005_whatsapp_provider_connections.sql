ALTER TABLE public.whatsapp_connections
  ADD COLUMN IF NOT EXISTS provider_instance_name text,
  ADD COLUMN IF NOT EXISTS provider_instance_id text,
  ADD COLUMN IF NOT EXISTS provider_token text,
  ADD COLUMN IF NOT EXISTS webhook_secret text;

UPDATE public.whatsapp_connections
SET provider_instance_name = 'vendra-' || organization_id::text
WHERE provider = 'whatsapp_cloud_api' AND provider_instance_name IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_connections_provider_instance_name_idx
  ON public.whatsapp_connections (provider, provider_instance_name)
  WHERE provider_instance_name IS NOT NULL;