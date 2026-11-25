create or replace function public.org_has_active_access(_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'admin')
  or (
    exists (select 1 from organizations o where o.id = _org and o.blocked_at is null)
    and exists (
      select 1 from subscriptions s where s.organization_id = _org and (
        (s.status = 'trial' and (s.trial_ends_at is null or s.trial_ends_at > now()))
        or s.status in ('active','payment_pending')
        or (s.status = 'canceled' and s.current_period_end > now())
      )
    )
  )
$$;