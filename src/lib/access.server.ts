/**
 * Server-side source of truth for "can this organization use the product right now".
 * The browser never decides access: every gate reads this module.
 */

export type AccessState =
  | "trialing"
  | "active"
  | "payment_pending"
  | "past_due"
  | "canceled"
  | "expired"
  | "suspended"
  | "blocked"
  | "courtesy"
  | "none";

export type AccessInfo = {
  state: AccessState;
  allowed: boolean;
  title: string;
  message: string;
  trialEndsAt: string | null;
  trialDaysLeft: number | null;
  planCode: string | null;
  currentPeriodEnd: string | null;
};

function daysBetween(target: string) {
  return Math.ceil((new Date(target).getTime() - Date.now()) / 86400000);
}

const COPY: Record<AccessState, { title: string; message: string }> = {
  trialing: {
    title: "Teste grátis ativo",
    message: "Você está no período de teste gratuito.",
  },
  active: { title: "Seu plano está ativo.", message: "Sua assinatura está em dia." },
  payment_pending: {
    title: "Estamos aguardando a confirmação do pagamento.",
    message:
      "Assim que a Cakto confirmar o pagamento, seu plano é liberado automaticamente. Isso costuma levar alguns minutos.",
  },
  past_due: {
    title: "Não foi possível confirmar seu pagamento.",
    message: "Verifique sua assinatura para continuar usando o Vendra.",
  },
  canceled: {
    title: "Seu plano foi cancelado.",
    message: "Escolha um plano para voltar a usar o Vendra. Seus dados continuam salvos.",
  },
  expired: {
    title: "Seu período gratuito de 7 dias terminou.",
    message:
      "Escolha um plano para continuar usando o Seu Vendedor de IA. Nada foi apagado: seus produtos, conversas e configurações continuam aqui.",
  },
  suspended: {
    title: "Sua assinatura está suspensa.",
    message: "Entre em contato com o suporte para reativar sua conta.",
  },
  blocked: {
    title: "Sua conta está temporariamente bloqueada.",
    message: "Fale com o suporte para entender o motivo e liberar o acesso.",
  },
  courtesy: {
    title: "Acesso liberado pela equipe Vendra.",
    message: "Sua empresa está com um acesso de cortesia. Não há cobrança neste período.",
  },
  none: {
    title: "Escolha um plano para começar.",
    message: "Sua conta ainda não tem um plano ativo.",
  },
};

function build(
  state: AccessState,
  allowed: boolean,
  extra: Partial<AccessInfo> = {},
): AccessInfo {
  return {
    state,
    allowed,
    title: COPY[state].title,
    message: COPY[state].message,
    trialEndsAt: null,
    trialDaysLeft: null,
    planCode: null,
    currentPeriodEnd: null,
    ...extra,
  };
}

/**
 * Reads the real subscription row, expires stale trials in the database and
 * returns the resulting access state.
 */
export async function resolveOrganizationAccess(organizationId: string): Promise<AccessInfo> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [{ data: org }, { data: subscription }] = await Promise.all([
    supabaseAdmin
      .from("organizations")
      .select("id, blocked_at, blocked_reason")
      .eq("id", organizationId)
      .maybeSingle(),
    supabaseAdmin
      .from("subscriptions")
      .select(
        "plan_code, status, trial_ends_at, current_period_end, canceled_at, billing_period",
      )
      .eq("organization_id", organizationId)
      .maybeSingle(),
  ]);

  if (org?.blocked_at) return build("blocked", false);

  const grant = await getActiveGrant(organizationId);
  if (grant) {
    return build("courtesy", true, { planCode: grant.plan_code, currentPeriodEnd: grant.ends_at });
  }
  if (!subscription) return build("none", false);

  const base = {
    planCode: subscription.plan_code,
    currentPeriodEnd: subscription.current_period_end,
    trialEndsAt: subscription.trial_ends_at,
  };

  if (subscription.status === "trial") {
    const endsAt = subscription.trial_ends_at;
    if (!endsAt) return build("trialing", true, base);
    if (new Date(endsAt).getTime() <= Date.now()) {
      // Enforced in the database, so it survives logout, refresh and device changes.
      await supabaseAdmin
        .from("subscriptions")
        .update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("organization_id", organizationId)
        .eq("status", "trial");
      return build("expired", false, base);
    }
    return build("trialing", true, { ...base, trialDaysLeft: Math.max(0, daysBetween(endsAt)) });
  }

  if (subscription.status === "active") return build("active", true, base);
  if (subscription.status === "payment_pending") return build("payment_pending", true, base);
  if (subscription.status === "canceled") {
    const until = subscription.current_period_end;
    const stillPaid = Boolean(until && new Date(until).getTime() > Date.now());
    return build("canceled", stillPaid, base);
  }
  if (subscription.status === "past_due") return build("past_due", false, base);
  if (subscription.status === "suspended") return build("suspended", false, base);
  return build("expired", false, base);
}

/** Throws a customer-safe message when the organization cannot use paid functionality. */
export async function requireActiveAccess(organizationId: string) {
  const access = await resolveOrganizationAccess(organizationId);
  if (!access.allowed) throw new Error(access.title);
  return access;
}

/** Current administrative courtesy grant, if any. Never a paid subscription. */
export async function getActiveGrant(organizationId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  const { data } = await supabaseAdmin
    .from("plan_grants")
    .select("id, plan_code, starts_at, ends_at, custom_limits, reason")
    .eq("organization_id", organizationId)
    .is("revoked_at", null)
    .lte("starts_at", now)
    .gt("ends_at", now)
    .order("ends_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}
