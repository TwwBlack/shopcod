update public.plans set limits = (limits - 'conversas_mes') || jsonb_build_object('mensagens_ia', v.n, 'mensagens_ia_anual', v.n)
from (select code, (array[5000,10000,20000])[row_number() over (order by sort_order)] n from public.plans where is_active) v
where plans.code = v.code and v.n is not null;
--> statement-breakpoint
alter table public.organizations add column if not exists ai_limit_message text;
--> statement-breakpoint
create or replace function public.ai_usage(_month date) returns table(organization_id uuid, total bigint)
language sql stable set search_path = public as $$
  select organization_id, sum(quantity)::bigint from usage_records
  where metric = 'ai_respostas' and period_month = _month group by 1 $$;
--> statement-breakpoint
create or replace function public.ai_usage_daily(_org uuid, _month date) returns table(day int, total bigint)
language sql stable set search_path = public as $$
  select extract(day from created_at)::int, sum(quantity)::bigint from usage_records
  where metric = 'ai_respostas' and period_month = _month and (_org is null or organization_id = _org)
  group by 1 $$;
--> statement-breakpoint
revoke execute on function public.ai_usage(date), public.ai_usage_daily(uuid, date) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function public.ai_usage(date), public.ai_usage_daily(uuid, date) to service_role;
