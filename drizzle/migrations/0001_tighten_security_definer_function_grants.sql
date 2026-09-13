-- 1) The public plans policy referenced has_role(), which forced EXECUTE on a
-- SECURITY DEFINER function for anonymous visitors. Split it so anonymous reads
-- only use is_active, and admins read all plans through an authenticated-only policy.
DROP POLICY IF EXISTS "plans are public" ON public.plans;

CREATE POLICY "plans are public"
ON public.plans
FOR SELECT
TO anon, authenticated
USING (is_active);

CREATE POLICY "admins read all plans"
ON public.plans
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 2) Revoke EXECUTE from anon on SECURITY DEFINER helpers. They are only needed
-- by signed-in users (RLS policies on org-scoped tables and role checks).
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_org_member(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_org_admin(uuid) FROM anon;

-- 3) handle_new_user is a trigger on auth.users; it never needs to be callable
-- directly by API roles.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;