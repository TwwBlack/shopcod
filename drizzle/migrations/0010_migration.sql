create or replace function public.org_has_active_access(_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'admin')
  or (
    exists (select 1 from organizations o where o.id = _org and o.blocked_at is null)
    and exists (
      select 1 from subscriptions s where s.organization_id = _org and (
        (s.status = 'trial' and coalesce(s.trial_ends_at, now()) > now() - interval '1 day')
        or (s.status in ('active','past_due') and (s.current_period_end is null or s.current_period_end > now() - interval '3 days'))
      )
    )
  )
$$;
grant execute on function public.org_has_active_access(uuid) to authenticated;

-- Only the org owner (or platform admin) may add themselves; no joining foreign orgs
drop policy if exists "self join own org" on public.organization_members;
create policy "self join own org" on public.organization_members for insert to authenticated
with check (
  public.has_role(auth.uid(),'admin')
  or (user_id = auth.uid() and exists (select 1 from organizations o where o.id = organization_id and o.owner_id = auth.uid()))
  or (public.is_org_admin(organization_id) and role <> 'owner')
);

-- Prevent tenants from changing block status, ownership
create or replace function public.guard_org_protected_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(),'admin') then
    if new.blocked_at is distinct from old.blocked_at or new.blocked_reason is distinct from old.blocked_reason
       or new.owner_id is distinct from old.owner_id then
      raise exception 'Alteração não permitida';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_org_protected_fields on public.organizations;
create trigger guard_org_protected_fields before update on public.organizations
for each row execute function public.guard_org_protected_fields();

create or replace function public.guard_member_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(),'admin')
     and (new.role = 'owner' or old.role = 'owner') and new.role is distinct from old.role then
    raise exception 'Alteração não permitida';
  end if;
  return new;
end $$;
drop trigger if exists guard_member_role on public.organization_members;
create trigger guard_member_role before update on public.organization_members
for each row execute function public.guard_member_role();

-- Expired/blocked orgs keep read access but cannot write
do $$ declare t text; begin
  foreach t in array array['products','ai_agents','automations','knowledge_entries','leads','conversations','conversation_messages','whatsapp_connections'] loop
    execute format('drop policy if exists "active access insert" on public.%I', t);
    execute format('drop policy if exists "active access update" on public.%I', t);
    execute format('create policy "active access insert" on public.%I as restrictive for insert to authenticated with check (public.org_has_active_access(organization_id))', t);
    execute format('create policy "active access update" on public.%I as restrictive for update to authenticated using (public.org_has_active_access(organization_id))', t);
  end loop;
end $$;