ALTER TABLE public.ai_agents
  ADD COLUMN IF NOT EXISTS adaptive_enabled boolean NOT NULL DEFAULT false;

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS summary text,
  ADD COLUMN IF NOT EXISTS memory jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS summary_message_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS communication_preferences jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS agent_id uuid REFERENCES public.ai_agents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT 'incoming',
  ADD COLUMN IF NOT EXISTS message_type text NOT NULL DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS processing_status text NOT NULL DEFAULT 'processed',
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS response_message_id uuid REFERENCES public.conversation_messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS media_path text,
  ADD COLUMN IF NOT EXISTS media_mime_type text,
  ADD COLUMN IF NOT EXISTS media_size_bytes integer,
  ADD COLUMN IF NOT EXISTS media_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS transcription text,
  ADD COLUMN IF NOT EXISTS processing_error text,
  ADD COLUMN IF NOT EXISTS provider_status text,
  ADD COLUMN IF NOT EXISTS status_updated_at timestamptz;

UPDATE public.conversation_messages m
SET direction = CASE WHEN m.author = 'customer' THEN 'incoming' ELSE 'outgoing' END,
    agent_id = c.agent_id,
    lead_id = c.lead_id
FROM public.conversations c
WHERE c.id = m.conversation_id
  AND (m.agent_id IS NULL OR m.lead_id IS NULL OR m.direction IS NULL);

ALTER TABLE public.conversation_messages
  ADD CONSTRAINT conversation_messages_direction_check CHECK (direction IN ('incoming','outgoing','system')),
  ADD CONSTRAINT conversation_messages_type_check CHECK (message_type IN ('text','audio','image','video','document')),
  ADD CONSTRAINT conversation_messages_processing_check CHECK (processing_status IN ('pending','processing','processed','failed'));

CREATE INDEX IF NOT EXISTS conversation_messages_agent_idx ON public.conversation_messages (agent_id, created_at);
CREATE INDEX IF NOT EXISTS conversation_messages_lead_idx ON public.conversation_messages (lead_id, created_at);
CREATE INDEX IF NOT EXISTS conversation_messages_latest_idx ON public.conversation_messages (conversation_id, created_at DESC, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS conversation_messages_external_unique
  ON public.conversation_messages (organization_id, external_id)
  WHERE external_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS leads_org_phone_unique ON public.leads (organization_id, phone);
CREATE UNIQUE INDEX IF NOT EXISTS conversations_whatsapp_lead_unique
  ON public.conversations (organization_id, lead_id)
  WHERE channel = 'whatsapp' AND is_simulation = false AND lead_id IS NOT NULL;

CREATE TABLE public.product_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
  category text,
  kind text NOT NULL,
  storage_path text NOT NULL UNIQUE,
  description text,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_media_kind_check CHECK (kind IN ('image','video','menu','price_table','catalog'))
);
CREATE INDEX product_media_product_idx ON public.product_media (product_id, sort_order, created_at);
CREATE INDEX product_media_org_category_idx ON public.product_media (organization_id, category, sort_order);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_media TO authenticated;
GRANT ALL ON public.product_media TO service_role;
ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;
CREATE POLICY "member reads product media" ON public.product_media
  FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "active access inserts product media" ON public.product_media
  FOR INSERT TO authenticated WITH CHECK ((select public.org_has_active_access(organization_id)));
CREATE POLICY "active access updates product media" ON public.product_media
  FOR UPDATE TO authenticated USING ((select public.org_has_active_access(organization_id))) WITH CHECK ((select public.org_has_active_access(organization_id)));
CREATE POLICY "active access deletes product media" ON public.product_media
  FOR DELETE TO authenticated USING ((select public.org_has_active_access(organization_id)));

UPDATE public.plans
SET capabilities = capabilities || '["memoria_conversas","midias_catalogo","multimodal"]'::jsonb,
    updated_at = now()
WHERE code IN ('start','pro','scale')
  AND NOT capabilities @> '["memoria_conversas"]'::jsonb;

UPDATE public.plans
SET capabilities = capabilities || '["vendedor_adaptativo"]'::jsonb,
    updated_at = now()
WHERE code IN ('pro','scale')
  AND NOT capabilities @> '["vendedor_adaptativo"]'::jsonb;

UPDATE public.plans
SET capabilities = capabilities || '["vendedor_adaptativo_aprimorado"]'::jsonb,
    updated_at = now()
WHERE code = 'scale'
  AND NOT capabilities @> '["vendedor_adaptativo_aprimorado"]'::jsonb;
