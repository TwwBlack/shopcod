import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { effectiveSubscriptionStatus } from "./subscription-state";

export type BillingProviderStatus = {
  configured: boolean;
  provider: "cakto";
  missing: string[];
};

/** Reads the organization's real subscription state. Access is never decided in the browser. */
export const getSubscription = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ organizationId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const [subscription, plans, events] = await Promise.all([
      context.supabase
        .from("subscriptions")
        .select("*, plans(*)")
        .eq("organization_id", data.organizationId)
        .maybeSingle(),
      context.supabase.from("plans").select("*").eq("is_active", true).order("sort_order"),
      context.supabase
        .from("billing_events")
        .select("id, event_type, status, created_at")
        .eq("organization_id", data.organizationId)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    const { caktoMissingCredentials } = await import("@/lib/cakto.server");
    const missing = caktoMissingCredentials();

    return {
      subscription: subscription.data ? { ...subscription.data, status: effectiveSubscriptionStatus(subscription.data) } : null,
      plans: plans.data ?? [],
      events: events.data ?? [],
      provider: {
        configured: missing.length === 0,
        provider: "cakto",
        missing,
      } as BillingProviderStatus,
    };
  });

/**
 * Starts a Cakto checkout by redirecting to the hosted payment link of the plan.
 * The link is created in the Cakto dashboard (product → offer → pay.cakto.com.br/...)
 * and pasted by the admin on the plan. No link = explicit "não configurado", never a fake URL.
 */
export const startCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        organizationId: z.string().uuid(),
        planCode: z.string().min(2).max(20),
        period: z.enum(["monthly", "yearly"]).default("monthly"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    await supabaseAdmin.from("analytics_events").insert({
      name: "checkout_started",
      organization_id: data.organizationId,
      user_id: context.userId,
      props: { plan: data.planCode, period: data.period },
    });

    const { data: plan } = await supabaseAdmin
      .from("plans")
      .select("code, cakto_checkout_url_monthly, cakto_checkout_url_yearly")
      .eq("code", data.planCode)
      .maybeSingle();

    const url =
      data.period === "yearly"
        ? (plan?.cakto_checkout_url_yearly ?? null)
        : (plan?.cakto_checkout_url_monthly ?? null);

    if (!url) {
      await supabaseAdmin.from("integration_logs").insert({
        organization_id: data.organizationId,
        integration: "cakto",
        level: "warn",
        message: `Checkout solicitado sem link de pagamento configurado para o plano ${data.planCode} (${data.period}).`,
      });
      return {
        status: "not_configured" as const,
        message:
          "O pagamento deste plano ainda não está ativo. Avise o suporte para concluir sua assinatura.",
      };
    }

    // Sempre identifica a organização no checkout. A Cakto devolve `sck` e os
    // `utm_*` no webhook (o `refId` é gerado pela própria Cakto e é ignorado),
    // então eles são a fonte de verdade — nunca o e-mail digitado no pagamento.
    const checkoutUrl = new URL(url);
    checkoutUrl.searchParams.set("sck", data.organizationId);
    checkoutUrl.searchParams.set("utm_content", data.organizationId);

    return { status: "ok" as const, url: checkoutUrl.toString() };
  });

export const cancelSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ organizationId: z.string().uuid(), reason: z.string().max(500).optional() })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("subscriptions")
      .update({
        status: "canceled",
        canceled_at: new Date().toISOString(),
        cancel_reason: data.reason ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos cancelar a assinatura agora.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("analytics_events").insert({
      name: "subscription_canceled",
      organization_id: data.organizationId,
      user_id: context.userId,
    });
    return { ok: true };
  });
