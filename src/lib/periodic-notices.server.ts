const DAY = 86_400_000;
import { effectiveSubscriptionStatus } from "./subscription-state";

export function expiredNoticeEntityId(
  organizationId: string,
  kind: "trial" | "paid",
  end: string | null,
) {
  const periodKey = end ? new Date(end).toISOString() : "sem-prazo";
  return `${organizationId}:ended:${kind}:${periodKey}`;
}

/**
 * Trial ending, renewal soon and usage-limit notices for one organization.
 * Dedupe keys (per date / per month) make repeated runs harmless, so this can
 * run on dashboard load and from the daily job.
 */
export async function runPeriodicNotices(organizationId: string) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { notifyOrganization } = await import("@/lib/notify.server");
    const { getEntitlements } = await import("@/lib/entitlements.server");
    const nowIso = new Date().toISOString();
    const soon = new Date(Date.now() + 3 * DAY).toISOString();
    const month = nowIso.slice(0, 7);

    const { data: sub } = await supabaseAdmin
      .from("subscriptions")
      .select("status, trial_ends_at, current_period_end")
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (!sub) return;

    if (effectiveSubscriptionStatus(sub) === "expired") {
      const trial = Boolean(sub.trial_ends_at && !sub.current_period_end);
      const end = trial ? sub.trial_ends_at : sub.current_period_end;
      const kind = trial ? "trial" : "paid";
      const entityId = expiredNoticeEntityId(organizationId, kind, end);
      const type = trial ? "trial_ended" : "plan_expired";
      const previousKey = `${organizationId}:ended:${kind}:${end ? new Date(end).toISOString() : "sem-prazo"}`;
      const legacyKey = `${organizationId}:ended:${end ?? "no-deadline"}`;
      const { data: existing } = await supabaseAdmin
        .from("user_notifications")
        .select("id")
        .eq("organization_id", organizationId)
        .eq("type", type)
        .in("related_entity_id", [...new Set([entityId, previousKey, legacyKey])])
        .limit(1);
      if (!existing?.length) {
        await notifyOrganization(organizationId, {
          type,
          title: trial ? "Seu teste grátis terminou" : "O período do seu plano terminou",
          message: "Se precisar de ajuda para continuar, fale com nossa equipe.",
          entityType: "subscription",
          entityId,
        });
      }
    }

    if (
      sub.status === "trial" &&
      sub.trial_ends_at &&
      sub.trial_ends_at > nowIso &&
      sub.trial_ends_at <= soon
    ) {
      await notifyOrganization(organizationId, {
        type: "trial_ending",
        title: "Teste grátis próximo do fim",
        message: `Seu teste grátis termina em ${new Date(sub.trial_ends_at).toLocaleDateString("pt-BR")}. Escolha um plano para continuar.`,
        link: "/app/assinatura",
        entityType: "subscription",
        entityId: `${organizationId}:trial:${sub.trial_ends_at.slice(0, 10)}`,
      });
    }
    if (
      sub.status === "active" &&
      sub.current_period_end &&
      sub.current_period_end > nowIso &&
      sub.current_period_end <= soon
    ) {
      await notifyOrganization(organizationId, {
        type: "renewal_soon",
        title: "Assinatura próxima da renovação",
        message: `Sua assinatura renova em ${new Date(sub.current_period_end).toLocaleDateString("pt-BR")}.`,
        link: "/app/assinatura",
        entityType: "subscription",
        entityId: `${organizationId}:renewal:${sub.current_period_end.slice(0, 10)}`,
      });
    }
    if (["trial", "active"].includes(effectiveSubscriptionStatus(sub))) {
      const ent = await getEntitlements(organizationId);
      const limit = ent.limits["mensagens_ia"];
      const used = ent.usage["mensagens_ia"] ?? 0;
      if (limit && limit > 0 && used >= limit * 0.8) {
        const reached = used >= limit;
        await notifyOrganization(organizationId, {
          type: reached ? "usage_limit_reached" : "usage_near_limit",
          title: reached ? "Limite de uso atingido" : "Limite de mensagens de IA próximo",
          message: `Você usou ${used} de ${limit} mensagens de IA este mês.`,
          link: "/app/assinatura",
          entityType: "usage",
          entityId: `${organizationId}:${reached ? "reached" : "near"}:${month}`,
        });
      }
    }
  } catch (error) {
    console.error("runPeriodicNotices failed", error);
  }
}
