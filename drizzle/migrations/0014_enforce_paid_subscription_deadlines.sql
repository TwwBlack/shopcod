CREATE OR REPLACE FUNCTION public.org_has_active_access(_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $$
 SELECT public.has_role(auth.uid(), 'admin') OR (
   EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = _org AND o.blocked_at IS NULL)
   AND (
     EXISTS (SELECT 1 FROM public.plan_grants g WHERE g.organization_id = _org AND g.revoked_at IS NULL AND g.starts_at <= now() AND g.ends_at > now())
     OR EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.organization_id = _org AND (
       (s.status = 'trial' AND (s.trial_ends_at IS NULL OR s.trial_ends_at > now()))
       OR (s.status = 'active' AND s.current_period_end > now())
       OR s.status = 'payment_pending'
       OR (s.status = 'canceled' AND s.current_period_end > now())
     ))
   )
 );
$$;
REVOKE EXECUTE ON FUNCTION public.org_has_active_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.org_has_active_access(uuid) TO authenticated, service_role;