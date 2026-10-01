CREATE TABLE public.user_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  scope text NOT NULL DEFAULT 'client' CHECK (scope IN ('admin','client')),
  type text NOT NULL,
  title text NOT NULL,
  message text,
  link text,
  related_entity_type text,
  related_entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_notifications_recipient_idx ON public.user_notifications (recipient_user_id, created_at DESC);
CREATE UNIQUE INDEX user_notifications_dedupe_idx ON public.user_notifications (recipient_user_id, type, related_entity_id) WHERE related_entity_id IS NOT NULL;
GRANT SELECT, UPDATE, DELETE ON public.user_notifications TO authenticated;
GRANT ALL ON public.user_notifications TO service_role;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Recipients read own notifications" ON public.user_notifications FOR SELECT TO authenticated USING (recipient_user_id = auth.uid());
CREATE POLICY "Recipients update own notifications" ON public.user_notifications FOR UPDATE TO authenticated USING (recipient_user_id = auth.uid()) WITH CHECK (recipient_user_id = auth.uid());
CREATE POLICY "Recipients delete own notifications" ON public.user_notifications FOR DELETE TO authenticated USING (recipient_user_id = auth.uid());

CREATE TABLE public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  scope text NOT NULL CHECK (scope IN ('admin','client')),
  event_type text NOT NULL,
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app','email','whatsapp','push')),
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, event_type, channel)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own prefs" ON public.notification_preferences FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own prefs" ON public.notification_preferences FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND (scope = 'client' OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "Users update own prefs" ON public.notification_preferences FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND (scope = 'client' OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "Users delete own prefs" ON public.notification_preferences FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text,
  amount_cents integer NOT NULL DEFAULT 0 CHECK (amount_cents >= 0),
  source text NOT NULL DEFAULT 'human' CHECK (source IN ('ai','human')),
  confirmed_by uuid,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sales_org_idx ON public.sales (organization_id, confirmed_at DESC);
GRANT SELECT ON public.sales TO authenticated;
GRANT ALL ON public.sales TO service_role;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read org sales" ON public.sales FOR SELECT TO authenticated USING (public.is_org_member(organization_id));

CREATE OR REPLACE FUNCTION public.notify_admins(_type text, _title text, _message text, _link text, _entity_type text, _entity_id text, _metadata jsonb DEFAULT '{}'::jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  insert into public.user_notifications (recipient_user_id, scope, type, title, message, link, related_entity_type, related_entity_id, metadata)
  select r.user_id, 'admin', _type, _title, _message, _link, _entity_type, _entity_id, coalesce(_metadata, '{}'::jsonb)
  from public.user_roles r
  where r.role = 'admin'
    and not exists (select 1 from public.notification_preferences p where p.user_id = r.user_id and p.event_type = _type and p.channel = 'in_app' and p.enabled = false)
  on conflict do nothing;
end;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_admins(text,text,text,text,text,text,jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  if new.email in ('gustavogames87589@gmail.com', 'shopcod87589@gmail.com') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  begin
    perform public.notify_admins('new_user', 'Novo usuário', 'Um novo usuário se cadastrou na plataforma: ' || coalesce(new.email, ''), '/admin/usuarios?user=' || new.id::text, 'user', new.id::text, jsonb_build_object('email', new.email));
  exception when others then null;
  end;
  return new;
end;
$function$;