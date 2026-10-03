import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

const DAY = 86_400_000;

/** Daily job: trial ending, renewal soon and usage limits. Dedupe keys make reruns harmless. */
export const Route = createFileRoute("/api/public/cron/notifications")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { notifyOrganization } = await import("@/lib/notify.server");
        const { getEntitlements } = await import("@/lib/entitlements.server");
        const now = Date.now();
        const soon = new Date(now + 3 * DAY).toISOString();
        const nowIso = new Date(now).toISOString();
        const month = new Date().toISOString().slice(0, 7);
        let sent = 0;

        const { data: subs } = await supabaseAdmin
          .from("subscriptions")
          .select("organization_id, status, trial_ends_at, current_period_end");

        for (const sub of subs ?? []) {
          if (sub.status === "trial" && sub.trial_ends_at && sub.trial_ends_at > nowIso && sub.trial_ends_at <= soon) {
            await notifyOrganization(sub.organization_id, {
              type: "trial_ending",
              title: "Teste grátis próximo do fim",
              message: `Seu teste grátis termina em ${new Date(sub.trial_ends_at).toLocaleDateString("pt-BR")}. Escolha um plano para continuar.`,
              link: "/app/assinatura",
              entityType: "subscription",
              entityId: `${sub.organization_id}:trial:${sub.trial_ends_at.slice(0, 10)}`,
            });
            sent++;
          }
          if (
            sub.status === "active" &&
            sub.current_period_end &&
            sub.current_period_end > nowIso &&
            sub.current_period_end <= soon
          ) {
            await notifyOrganization(sub.organization_id, {
              type: "renewal_soon",
              title: "Assinatura próxima da renovação",
              message: `Sua assinatura renova em ${new Date(sub.current_period_end).toLocaleDateString("pt-BR")}.`,
              link: "/app/assinatura",
              entityType: "subscription",
              entityId: `${sub.organization_id}:renewal:${sub.current_period_end.slice(0, 10)}`,
            });
            sent++;
          }
          if (sub.status === "trial" || sub.status === "active") {
            const ent = await getEntitlements(sub.organization_id);
            const limit = ent.limits["conversas_mes"];
            const used = ent.usage["conversas_mes"] ?? 0;
            if (limit && limit > 0) {
              const reached = used >= limit;
              if (reached || used >= limit * 0.8) {
                await notifyOrganization(sub.organization_id, {
                  type: reached ? "usage_limit_reached" : "usage_near_limit",
                  title: reached ? "Limite de uso atingido" : "Limite de conversas próximo",
                  message: `Você usou ${used} de ${limit} conversas este mês.`,
                  link: "/app/assinatura",
                  entityType: "usage",
                  entityId: `${sub.organization_id}:${reached ? "reached" : "near"}:${month}`,
                });
                sent++;
              }
            }
          }
        }
        return Response.json({ ok: true, sent });
      },
    },
  },
});
