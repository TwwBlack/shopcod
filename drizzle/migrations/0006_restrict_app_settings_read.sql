drop policy if exists "settings readable" on public.app_settings;

create policy "public settings readable"
on public.app_settings
for select
to anon, authenticated
using (key in ('trial', 'annual_discount'));