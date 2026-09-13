ALTER TABLE public.plans ADD COLUMN IF NOT EXISTS capabilities jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.plans
SET capabilities = '["catalogo","atendimento_ia","simulacao","metricas_basicas"]'::jsonb,
    features = '["Catálogo de produtos","Atendimento automático no WhatsApp","Painel com métricas básicas"]'::jsonb,
    updated_at = now()
WHERE code = 'start';

UPDATE public.plans
SET capabilities = '["catalogo","atendimento_ia","simulacao","metricas_basicas","followup","qualificacao_leads","analytics_avancado","recuperacao_clientes"]'::jsonb,
    features = '["Follow-up automático","Qualificação de leads","Analytics avançado","Recuperação de clientes"]'::jsonb,
    updated_at = now()
WHERE code = 'pro';

UPDATE public.plans
SET capabilities = '["catalogo","atendimento_ia","simulacao","metricas_basicas","followup","qualificacao_leads","analytics_avancado","recuperacao_clientes","suporte_prioritario"]'::jsonb,
    features = '["Suporte prioritário"]'::jsonb,
    updated_at = now()
WHERE code = 'scale';