-- Functions get EXECUTE granted to PUBLIC by default; revoking from anon alone
-- is not enough. Remove the PUBLIC grant and give it back only where needed.

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_org_member(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_org_admin(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;

-- Signed-in users legitimately need these: org-scoped RLS policies call
-- is_org_member/is_org_admin, and has_role backs admin checks.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_org_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_org_admin(uuid) TO authenticated, service_role;

-- handle_new_user only runs as a trigger on auth.users; nobody calls it directly.
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;