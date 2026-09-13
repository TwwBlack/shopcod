import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
      subscription: subscription.data,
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
 * Starts a Cakto checkout. When credentials are missing this returns an explicit
 * "não configurado" result instead of a fake success.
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
    const { caktoFetch, caktoMissingCredentials } = await import("@/lib/cakto.server");
    const missing = caktoMissingCredentials();

    await supabaseAdmin.from("analytics_events").insert({
      name: "checkout_started",
      organization_id: data.organizationId,
      user_id: context.userId,
      props: { plan: data.planCode, period: data.period },
    });

    if (missing.length > 0) {
      await supabaseAdmin.from("integration_logs").insert({
        organization_id: data.organizationId,
        integration: "cakto",
        level: "warn",
        message: "Checkout solicitado sem credenciais da Cakto configuradas.",
      });
      return {
        status: "not_configured" as const,
        message:
          "O pagamento ainda não está ativo: as credenciais da Cakto não foram configuradas nesta instalação.",
      };
    }

    const base = process.env["CAKTO_CHECKOUT_BASE_URL"] ?? "https://api.cakto.com.br/v1";
    try {
      const checkoutPath = process.env["CAKTO_CHECKOUT_PATH"] ?? "/checkouts";
      const endpoint = `${base.replace(/\/$/, "")}/${checkoutPath.replace(/^\//, "")}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          plan: data.planCode,
          plan_code: data.planCode,
          billing_period: data.period,
          reference: data.organizationId,
        }),
      });
      if (!response.ok) throw new Error(`Cakto respondeu ${response.status}`);
      const payload = (await response.json()) as { checkout_url?: string; url?: string };
      const url = payload.checkout_url ?? payload.url;
      if (!url) throw new Error("Resposta da Cakto sem endereço de checkout.");
      return { status: "ok" as const, url };
    } catch (error) {
      await supabaseAdmin.from("integration_logs").insert({
        organization_id: data.organizationId,
        integration: "cakto",
        level: "error",
        message: String((error as Error).message),
      });
      return {
        status: "error" as const,
        message: "Não conseguimos abrir o pagamento agora. Tente novamente em instantes.",
      };
    }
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
