import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: never; userId: string }) {
  const supabase = context.supabase as unknown as {
    rpc: (fn: string, args: Record<string, string>) => Promise<{ data: boolean | null }>;
  };
  const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Acesso restrito.");
}

export const isPlatformAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { admin: Boolean(data) };
  });

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [orgs, subs, plans, events, logs, usage, settings] = await Promise.all([
      supabaseAdmin.from("organizations").select("id, name, created_at").order("created_at", { ascending: false }).limit(50),
      supabaseAdmin.from("subscriptions").select("organization_id, plan_code, status, trial_ends_at"),
      supabaseAdmin.from("plans").select("*").order("sort_order"),
      supabaseAdmin
        .from("billing_events")
        .select("id, event_type, status, created_at")
        .order("created_at", { ascending: false })
        .limit(25),
      supabaseAdmin
        .from("integration_logs")
        .select("id, integration, level, message, created_at")
        .order("created_at", { ascending: false })
        .limit(25),
      supabaseAdmin.from("usage_records").select("metric, quantity"),
      supabaseAdmin.from("app_settings").select("*"),
    ]);

    const usageByMetric: Record<string, number> = {};
    for (const record of usage.data ?? []) {
      usageByMetric[record.metric] = (usageByMetric[record.metric] ?? 0) + record.quantity;
    }

    return {
      organizations: orgs.data ?? [],
      subscriptions: subs.data ?? [],
      plans: plans.data ?? [],
      billingEvents: events.data ?? [],
      logs: logs.data ?? [],
      usage: usageByMetric,
      settings: settings.data ?? [],
    };
  });

const planSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(40),
  price_month_cents: z.number().int().min(0),
  price_year_cents: z.number().int().min(0),
  is_active: z.boolean(),
  is_recommended: z.boolean(),
  limits: z.record(z.string(), z.number().int().min(0)),
  cakto_checkout_url_monthly: z.string().url().max(500).or(z.literal("")).optional(),
  cakto_checkout_url_yearly: z.string().url().max(500).or(z.literal("")).optional(),
});

export const savePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => planSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("plans")
      .update({
        name: data.name,
        price_month_cents: data.price_month_cents,
        price_year_cents: data.price_year_cents,
        is_active: data.is_active,
        is_recommended: data.is_recommended,
        limits: data.limits as never,
        cakto_checkout_url_monthly: data.cakto_checkout_url_monthly || null,
        cakto_checkout_url_yearly: data.cakto_checkout_url_yearly || null,
        updated_at: new Date().toISOString(),
      })
      .eq("code", data.code);
    if (error) throw new Error("Não conseguimos salvar o plano.");
    return { ok: true };
  });

export const saveSetting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ key: z.string().min(2).max(40), value: z.record(z.string(), z.unknown()) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_settings")
      .upsert({ key: data.key, value: data.value as never, updated_at: new Date().toISOString() });
    if (error) throw new Error("Não conseguimos salvar a configuração.");
    return { ok: true };
  });

/**
 * Real connection test against Cakto: requests an OAuth2 token and lists products.
 * Returns only the outcome — credentials and tokens never reach the browser.
 */
export const testCaktoConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { caktoFetch, caktoMissingCredentials, resetCaktoTokenCache } = await import(
      "@/lib/cakto.server"
    );
    const missing = caktoMissingCredentials();
    if (missing.length > 0) {
      return { status: "awaiting_credentials" as const, message: `Faltam: ${missing.join(", ")}` };
    }
    resetCaktoTokenCache();
    try {
      // Getting an OAuth2 token already proves the credentials are valid.
      const { getCaktoAccessToken } = await import("@/lib/cakto.server");
      await getCaktoAccessToken();
      // Listing products additionally confirms the key's read scope.
      const response = await caktoFetch("/public_api/products/?page_size=1");
      if (response.status === 403) {
        return {
          status: "connected" as const,
          message:
            "Credenciais válidas e conexão funcionando. Para consultar produtos pela API, ative o escopo de leitura de produtos na chave da Cakto.",
        };
      }
      if (!response.ok) {
        const detail = (await response.text().catch(() => "")).slice(0, 200);
        return {
          status: "error" as const,
          message: `A Cakto respondeu ${response.status}. ${detail}`.trim(),
        };
      }
      return { status: "connected" as const, message: "Conexão com a Cakto funcionando." };
    } catch (error) {
      return { status: "error" as const, message: String((error as Error).message) };
    }
  });
