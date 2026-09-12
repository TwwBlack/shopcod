-- ============ ENUMS ============
create type public.app_role as enum ('admin', 'user');
create type public.org_member_role as enum ('owner', 'admin', 'member');
create type public.subscription_status as enum ('trial','active','past_due','canceled','expired','payment_pending','suspended');
create type public.product_status as enum ('active','draft','archived');
create type public.lead_status as enum ('novo','em_atendimento','interessado','quente','aguardando_pagamento','cliente','perdido');
create type public.message_author as enum ('customer','ai','human','system');
create type public.conversation_mode as enum ('ai','human','paused');
create type public.integration_status as enum ('not_configured','awaiting_credentials','connecting','connected','error','disconnected');

-- ============ PROFILES / ROLES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  theme_preference text not null default 'system',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile select" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid());
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- ============ ORGANIZATIONS ============
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  onboarding_step int not null default 1,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.organizations to authenticated;
grant all on public.organizations to service_role;
alter table public.organizations enable row level security;

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_member_role not null default 'member',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
grant select, insert, update, delete on public.organization_members to authenticated;
grant all on public.organization_members to service_role;
alter table public.organization_members enable row level security;

create or replace function public.is_org_member(_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = _org and m.user_id = auth.uid()
  )
$$;

create or replace function public.is_org_admin(_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = _org and m.user_id = auth.uid() and m.role in ('owner','admin')
  )
$$;

create policy "member reads org" on public.organizations for select to authenticated using (public.is_org_member(id) or public.has_role(auth.uid(),'admin'));
create policy "owner creates org" on public.organizations for insert to authenticated with check (owner_id = auth.uid());
create policy "admin updates org" on public.organizations for update to authenticated using (public.is_org_admin(id));

create policy "member reads membership" on public.organization_members for select to authenticated using (user_id = auth.uid() or public.is_org_member(organization_id) or public.has_role(auth.uid(),'admin'));
create policy "self join own org" on public.organization_members for insert to authenticated with check (user_id = auth.uid() or public.is_org_admin(organization_id));
create policy "org admin manages members" on public.organization_members for update to authenticated using (public.is_org_admin(organization_id));
create policy "org admin removes members" on public.organization_members for delete to authenticated using (public.is_org_admin(organization_id));

-- ============ PLANS / SUBSCRIPTIONS ============
create table public.plans (
  code text primary key,
  name text not null,
  description text,
  price_month_cents int not null,
  price_year_cents int not null,
  is_recommended boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  features jsonb not null default '[]'::jsonb,
  limits jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
grant select on public.plans to anon, authenticated;
grant all on public.plans to service_role;
alter table public.plans enable row level security;
create policy "plans are public" on public.plans for select to anon, authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "admins manage plans" on public.plans for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

insert into public.plans (code,name,description,price_month_cents,price_year_cents,is_recommended,sort_order,features,limits) values
('start','Start','Para quem está começando a organizar o atendimento.',4990,47900,false,1,
 '["1 vendedor de IA","Catálogo de produtos","Atendimento automático","Painel com métricas básicas","1 conexão de WhatsApp"]'::jsonb,
 '{"conversas_mes":300,"produtos":30,"agentes":1,"conexoes_whatsapp":1,"membros":1,"automacoes":1}'::jsonb),
('pro','Pro','Para quem quer transformar conversas em vendas.',9990,95900,true,2,
 '["Tudo do Start","Mais conversas por mês","Follow-up automático","Qualificação de leads","Analytics avançado","Recuperação de clientes"]'::jsonb,
 '{"conversas_mes":1500,"produtos":300,"agentes":2,"conexoes_whatsapp":2,"membros":3,"automacoes":10}'::jsonb),
('scale','Scale','Para operações com volume alto de atendimento.',19990,191900,false,3,
 '["Tudo do Pro","Limites ampliados","Vários vendedores de IA","Equipe com vários usuários","Suporte prioritário"]'::jsonb,
 '{"conversas_mes":6000,"produtos":2000,"agentes":6,"conexoes_whatsapp":5,"membros":10,"automacoes":50}'::jsonb);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  plan_code text not null references public.plans(code),
  status public.subscription_status not null default 'trial',
  billing_period text not null default 'monthly',
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  provider text not null default 'cakto',
  provider_customer_id text,
  provider_subscription_id text,
  canceled_at timestamptz,
  cancel_reason text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;
alter table public.subscriptions enable row level security;
create policy "member reads subscription" on public.subscriptions for select to authenticated using (public.is_org_member(organization_id) or public.has_role(auth.uid(),'admin'));

create table public.billing_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  provider text not null default 'cakto',
  event_type text not null,
  external_id text,
  status text not null default 'received',
  error text,
  payload jsonb,
  created_at timestamptz not null default now()
);
grant select on public.billing_events to authenticated;
grant all on public.billing_events to service_role;
alter table public.billing_events enable row level security;
create policy "admins read billing events" on public.billing_events for select to authenticated using (public.has_role(auth.uid(),'admin') or (organization_id is not null and public.is_org_member(organization_id)));

create table public.usage_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric text not null,
  quantity int not null default 1,
  period_month date not null default date_trunc('month', now())::date,
  created_at timestamptz not null default now()
);
create index usage_records_org_metric_idx on public.usage_records (organization_id, metric, period_month);
grant select on public.usage_records to authenticated;
grant all on public.usage_records to service_role;
alter table public.usage_records enable row level security;
create policy "member reads usage" on public.usage_records for select to authenticated using (public.is_org_member(organization_id) or public.has_role(auth.uid(),'admin'));

-- ============ BUSINESS / AI ============
create table public.business_profiles (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  category text,
  what_we_sell text,
  description text,
  opening_hours text,
  location text,
  delivery_info text,
  payment_info text,
  warranty_info text,
  policies text,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.business_profiles to authenticated;
grant all on public.business_profiles to service_role;
alter table public.business_profiles enable row level security;
create policy "member reads business" on public.business_profiles for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes business" on public.business_profiles for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member updates business" on public.business_profiles for update to authenticated using (public.is_org_member(organization_id));

create table public.ai_agents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null default 'Ana',
  role_title text not null default 'Vendedora virtual',
  personality text not null default 'amigavel',
  objective text not null default 'vender',
  greeting text,
  custom_instructions text,
  handoff_rules text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.ai_agents to authenticated;
grant all on public.ai_agents to service_role;
alter table public.ai_agents enable row level security;
create policy "member reads agents" on public.ai_agents for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes agents" on public.ai_agents for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member updates agents" on public.ai_agents for update to authenticated using (public.is_org_member(organization_id));
create policy "member deletes agents" on public.ai_agents for delete to authenticated using (public.is_org_member(organization_id));

create table public.knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  content text not null,
  kind text not null default 'faq',
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.knowledge_entries to authenticated;
grant all on public.knowledge_entries to service_role;
alter table public.knowledge_entries enable row level security;
create policy "member reads kb" on public.knowledge_entries for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes kb" on public.knowledge_entries for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member updates kb" on public.knowledge_entries for update to authenticated using (public.is_org_member(organization_id));
create policy "member deletes kb" on public.knowledge_entries for delete to authenticated using (public.is_org_member(organization_id));

-- ============ PRODUCTS ============
create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  price_cents int not null default 0,
  promo_price_cents int,
  payment_link text,
  sku text,
  image_url text,
  category text,
  status public.product_status not null default 'active',
  is_available boolean not null default true,
  extra_info text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_org_idx on public.products (organization_id, status);
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "member reads products" on public.products for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes products" on public.products for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member updates products" on public.products for update to authenticated using (public.is_org_member(organization_id));
create policy "member deletes products" on public.products for delete to authenticated using (public.is_org_member(organization_id));

-- ============ LEADS / CONVERSATIONS ============
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  status public.lead_status not null default 'novo',
  tags text[] not null default '{}',
  notes text,
  source text not null default 'simulacao',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_org_idx on public.leads (organization_id, status);
grant select, insert, update, delete on public.leads to authenticated;
grant all on public.leads to service_role;
alter table public.leads enable row level security;
create policy "member reads leads" on public.leads for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes leads" on public.leads for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member updates leads" on public.leads for update to authenticated using (public.is_org_member(organization_id));
create policy "member deletes leads" on public.leads for delete to authenticated using (public.is_org_member(organization_id));

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  agent_id uuid references public.ai_agents(id) on delete set null,
  channel text not null default 'simulacao',
  is_simulation boolean not null default true,
  mode public.conversation_mode not null default 'ai',
  title text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index conversations_org_idx on public.conversations (organization_id, last_message_at desc);
grant select, insert, update, delete on public.conversations to authenticated;
grant all on public.conversations to service_role;
alter table public.conversations enable row level security;
create policy "member reads conversations" on public.conversations for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes conversations" on public.conversations for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member updates conversations" on public.conversations for update to authenticated using (public.is_org_member(organization_id));
create policy "member deletes conversations" on public.conversations for delete to authenticated using (public.is_org_member(organization_id));

create table public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  author public.message_author not null,
  content text not null,
  is_simulated boolean not null default true,
  created_at timestamptz not null default now()
);
create index conversation_messages_conv_idx on public.conversation_messages (conversation_id, created_at);
grant select, insert, delete on public.conversation_messages to authenticated;
grant all on public.conversation_messages to service_role;
alter table public.conversation_messages enable row level security;
create policy "member reads messages" on public.conversation_messages for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes messages" on public.conversation_messages for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member deletes messages" on public.conversation_messages for delete to authenticated using (public.is_org_member(organization_id));

-- ============ AUTOMATIONS / WHATSAPP ============
create table public.automations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  trigger_type text not null,
  delay_minutes int not null default 1440,
  message text not null,
  is_active boolean not null default false,
  requires_consent boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.automations to authenticated;
grant all on public.automations to service_role;
alter table public.automations enable row level security;
create policy "member reads automations" on public.automations for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes automations" on public.automations for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member updates automations" on public.automations for update to authenticated using (public.is_org_member(organization_id));
create policy "member deletes automations" on public.automations for delete to authenticated using (public.is_org_member(organization_id));

create table public.whatsapp_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  label text not null default 'Principal',
  phone_number text,
  provider text not null default 'whatsapp_cloud_api',
  status public.integration_status not null default 'not_configured',
  last_error text,
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.whatsapp_connections to authenticated;
grant all on public.whatsapp_connections to service_role;
alter table public.whatsapp_connections enable row level security;
create policy "member reads wa" on public.whatsapp_connections for select to authenticated using (public.is_org_member(organization_id));
create policy "member writes wa" on public.whatsapp_connections for insert to authenticated with check (public.is_org_member(organization_id));
create policy "member updates wa" on public.whatsapp_connections for update to authenticated using (public.is_org_member(organization_id));
create policy "member deletes wa" on public.whatsapp_connections for delete to authenticated using (public.is_org_member(organization_id));

-- ============ NOTIFICATIONS / LOGS / ANALYTICS / SETTINGS ============
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  body text,
  kind text not null default 'info',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "member reads notifications" on public.notifications for select to authenticated using (public.is_org_member(organization_id));
create policy "member updates notifications" on public.notifications for update to authenticated using (public.is_org_member(organization_id));

create table public.integration_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  integration text not null,
  level text not null default 'info',
  message text not null,
  context jsonb,
  created_at timestamptz not null default now()
);
grant select on public.integration_logs to authenticated;
grant all on public.integration_logs to service_role;
alter table public.integration_logs enable row level security;
create policy "admins read integration logs" on public.integration_logs for select to authenticated using (public.has_role(auth.uid(),'admin') or (organization_id is not null and public.is_org_member(organization_id)));

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  actor_id uuid,
  action text not null,
  entity text,
  entity_id text,
  context jsonb,
  created_at timestamptz not null default now()
);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "admins read audit logs" on public.audit_logs for select to authenticated using (public.has_role(auth.uid(),'admin') or (organization_id is not null and public.is_org_admin(organization_id)));

create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  user_id uuid,
  name text not null,
  props jsonb,
  created_at timestamptz not null default now()
);
create index analytics_events_name_idx on public.analytics_events (name, created_at desc);
grant select on public.analytics_events to authenticated;
grant all on public.analytics_events to service_role;
alter table public.analytics_events enable row level security;
create policy "admins read analytics" on public.analytics_events for select to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
grant select on public.app_settings to anon, authenticated;
grant all on public.app_settings to service_role;
alter table public.app_settings enable row level security;
create policy "settings readable" on public.app_settings for select to anon, authenticated using (true);
create policy "admins write settings" on public.app_settings for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

insert into public.app_settings (key, value) values
('trial', '{"days":7}'::jsonb),
('annual_discount', '{"percent":20}'::jsonb),
('feature_flags', '{"whatsapp_live":false,"billing_live":false,"followups":false}'::jsonb);

-- ============ SIGNUP TRIGGER ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();