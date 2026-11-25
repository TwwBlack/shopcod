create table public.plan_grants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  plan_code text not null references public.plans(code),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  reason text not null,
  custom_limits jsonb,
  granted_by uuid not null,
  revoked_at timestamptz,
  revoked_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index plan_grants_org_idx on public.plan_grants(organization_id, ends_at);
grant select on public.plan_grants to authenticated;
grant all on public.plan_grants to service_role;
alter table public.plan_grants enable row level security;
create policy "admins read grants" on public.plan_grants for select to authenticated
using (public.has_role(auth.uid(),'admin') or public.is_org_member(organization_id));

create or replace function public.org_has_active_access(_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'admin')
  or (
    exists (select 1 from organizations o where o.id = _org and o.blocked_at is null)
    and (
      exists (select 1 from plan_grants g where g.organization_id = _org and g.revoked_at is null and g.starts_at <= now() and g.ends_at > now())
      or exists (
        select 1 from subscriptions s where s.organization_id = _org and (
          (s.status = 'trial' and (s.trial_ends_at is null or s.trial_ends_at > now()))
          or s.status in ('active','payment_pending')
          or (s.status = 'canceled' and s.current_period_end > now())
        )
      )
    )
  )
$$;