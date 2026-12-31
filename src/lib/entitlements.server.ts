/**
 * Server-side source of truth for plan limits and plan capabilities.
 * Values are always read from public.plans, never hardcoded, so the pricing
 * page, the app and the backend always agree.
 */

import { capabilityLabel, limitName } from "@/lib/plan-catalog";

export type Entitlements = {
  planCode: string | null;
  planName: string | null;
  limits: Record<string, number>;
  capabilities: string[];
  usage: Record<string, number>;
};

function monthStart() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/** Reads the plan of the organization plus the real current usage of each limit. */
export async function getEntitlements(organizationId: string): Promise<Entitlements> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { getActiveGrant } = await import("@/lib/access.server");
  const grant = await getActiveGrant(organizationId);
  const { data: subscription } = grant
    ? await supabaseAdmin
        .from("plans")
        .select("code, name, limits, capabilities")
        .eq("code", grant.plan_code)
        .maybeSingle()
        .then((r) => ({ data: r.data ? { plan_code: r.data.code, plans: r.data } : null }))
    : await supabaseAdmin
        .from("subscriptions")
        .select("plan_code, plans(code, name, limits, capabilities)")
        .eq("organization_id", organizationId)
        .maybeSingle();

  const plan = subscription?.plans as
    | { code: string; name: string; limits: unknown; capabilities: unknown }
    | null;

  const limits = {
    ...((plan?.limits ?? {}) as Record<string, number>),
    ...((grant?.custom_limits ?? {}) as Record<string, number>),
  };
  // Assinantes anuais têm cota mensal própria; liberação manual do admin prevalece.
  if (!grant) {
    const { data: sub } = await supabaseAdmin
      .from("subscriptions")
      .select("billing_period, status")
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (sub && sub.billing_period !== "monthly" && limits["mensagens_ia_anual"] != null)
      limits["mensagens_ia"] = limits["mensagens_ia_anual"];
    if (sub?.status === "trial") limits["mensagens_ia"] = Math.min(limits["mensagens_ia"] ?? 50, 50);
  }
  const capabilities = Array.isArray(plan?.capabilities) ? (plan?.capabilities as string[]) : [];

  const [agents, products, connections, members, automations, aiUsage] = await Promise.all([
    supabaseAdmin
      .from("ai_agents")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId),
    supabaseAdmin
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .neq("status", "archived"),
    supabaseAdmin
      .from("whatsapp_connections")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId),
    supabaseAdmin
      .from("organization_members")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId),
    supabaseAdmin
      .from("automations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId),
    supabaseAdmin.rpc("ai_usage" as never, { _month: monthStart().slice(0, 10) } as never),
  ]);

  return {
    planCode: plan?.code ?? subscription?.plan_code ?? null,
    planName: plan?.name ?? null,
    limits,
    capabilities,
    usage: {
      agentes: agents.count ?? 0,
      produtos: products.count ?? 0,
      conexoes_whatsapp: connections.count ?? 0,
      membros: members.count ?? 0,
      automacoes: automations.count ?? 0,
      mensagens_ia: Number(
        ((aiUsage.data ?? []) as { organization_id: string; total: number }[]).find(
          (row) => row.organization_id === organizationId,
        )?.total ?? 0,
      ),
    },
  };
}

export class PlanLimitError extends Error {}

/**
 * Throws a customer-safe Portuguese message when the organization already uses
 * everything the current plan includes.
 */
export async function assertWithinLimit(organizationId: string, key: string) {
  const entitlements = await getEntitlements(organizationId);
  const limit = Number(entitlements.limits[key] ?? 0);
  const used = Number(entitlements.usage[key] ?? 0);

  if (limit > 0 && used < limit) return { limit, used, entitlements };

  const planName = entitlements.planName ?? "seu plano";
  throw new PlanLimitError(
    limit > 0
      ? `Você já usa ${limit} ${limitName(key, limit !== 1)} — esse é o limite do plano ${planName}. Faça upgrade para liberar mais.`
      : `O plano ${planName} não inclui ${limitName(key)}. Faça upgrade para liberar esse recurso.`,
  );
}

/** Throws when the plan does not include a capability (follow-up, analytics avançado, ...). */
export async function assertCapability(organizationId: string, capability: string) {
  const entitlements = await getEntitlements(organizationId);
  if (entitlements.capabilities.includes(capability)) return entitlements;
  throw new PlanLimitError(
    `${capabilityLabel(capability)} não está incluído no plano ${entitlements.planName ?? "atual"}. Faça upgrade para usar esse recurso.`,
  );
}

/** Soft check used where the caller must not throw (webhooks). */
export async function withinLimit(organizationId: string, key: string) {
  const entitlements = await getEntitlements(organizationId);
  const limit = Number(entitlements.limits[key] ?? 0);
  const used = Number(entitlements.usage[key] ?? 0);
  return { ok: limit > 0 && used < limit, limit, used };
}
