import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type Workspace = Awaited<ReturnType<typeof getWorkspace>>;

async function loadTrialDays(supabase: {
  from: (table: "app_settings") => {
    select: (columns: string) => {
      eq: (column: string, value: string) => { maybeSingle: () => Promise<{ data: unknown }> };
    };
  };
}) {
  const { data } = await supabase.from("app_settings").select("value").eq("key", "trial").maybeSingle();
  const value = data as { value?: { days?: number } } | null;
  return Number(value?.value?.days ?? 7);
}

/** Everything the app shell needs: organization, plan, agent, integration state and activation. */
export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const { data: membership } = await supabase
      .from("organization_members")
      .select("organization_id, role")
      .eq("user_id", userId)
      .order("created_at")
      .limit(1)
      .maybeSingle();

    if (!membership) {
      return { organization: null } as const;
    }

    const orgId = membership.organization_id;

    const [org, business, agents, subscription, products, leads, conversations, whatsapp, usage] =
      await Promise.all([
        supabase.from("organizations").select("*").eq("id", orgId).maybeSingle(),
        supabase.from("business_profiles").select("*").eq("organization_id", orgId).maybeSingle(),
        supabase.from("ai_agents").select("*").eq("organization_id", orgId).order("created_at"),
        supabase
          .from("subscriptions")
          .select("*, plans(*)")
          .eq("organization_id", orgId)
          .maybeSingle(),
        supabase
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", orgId)
          .neq("status", "archived"),
        supabase
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", orgId),
        supabase
          .from("conversations")
          .select("id, is_simulation")
          .eq("organization_id", orgId)
          .limit(500),
        supabase
          .from("whatsapp_connections")
          .select("*")
          .eq("organization_id", orgId)
          .order("created_at")
          .limit(1)
          .maybeSingle(),
        supabase
          .from("usage_records")
          .select("metric, quantity")
          .eq("organization_id", orgId)
          .eq("period_month", new Date(new Date().setDate(1)).toISOString().slice(0, 10)),
      ]);

    const usageByMetric: Record<string, number> = {};
    for (const record of usage.data ?? []) {
      usageByMetric[record.metric] = (usageByMetric[record.metric] ?? 0) + record.quantity;
    }

    const agent = agents.data?.[0] ?? null;
    const conversationList = conversations.data ?? [];
    const realConversations = conversationList.filter((item) => !item.is_simulation).length;
    const testedAgent = conversationList.length > 0;

    const checklist = [
      { key: "empresa", label: "Empresa cadastrada", done: Boolean(org.data) },
      { key: "produto", label: "Primeiro produto cadastrado", done: (products.count ?? 0) > 0 },
      {
        key: "vendedor",
        label: "Vendedor configurado",
        done: Boolean(agent && (agent.custom_instructions || business.data?.what_we_sell)),
      },
      { key: "teste", label: "Vendedor testado", done: testedAgent },
      {
        key: "whatsapp",
        label: "WhatsApp conectado",
        done: whatsapp.data?.status === "connected",
      },
      { key: "atendimento", label: "Primeiro atendimento real", done: realConversations > 0 },
    ];
    const activation = Math.round(
      (checklist.filter((item) => item.done).length / checklist.length) * 100,
    );

    const trialDays = await loadTrialDays(supabase as never);

    // Access is decided on the server from the real subscription row.
    const { resolveOrganizationAccess } = await import("@/lib/access.server");
    const access = await resolveOrganizationAccess(orgId);

    // Trial/renewal/usage notices; deduped per date/month so repeated loads are harmless.
    const { runPeriodicNotices } = await import("@/lib/periodic-notices.server");
    await runPeriodicNotices(orgId);

    // Plan limits and capabilities come from the database plan, never from the browser.
    const { getEntitlements } = await import("@/lib/entitlements.server");
    const entitlements = await getEntitlements(orgId);

    return {
      access,
      entitlements,
      organization: org.data,
      role: membership.role,
      business: business.data,
      agent,
      agents: agents.data ?? [],
      subscription: subscription.data ? {
        ...subscription.data,
        status: (await import("@/lib/subscription-state")).effectiveSubscriptionStatus(subscription.data),
      } : null,
      counts: {
        products: products.count ?? 0,
        leads: leads.count ?? 0,
        conversations: conversationList.length,
        realConversations,
      },
      whatsapp: whatsapp.data,
      usage: usageByMetric,
      checklist,
      activation,
      trialDays,
    } as const;
  });

const bootstrapSchema = z.object({
  businessName: z.string().min(2).max(80),
  category: z.string().min(2).max(60),
  whatWeSell: z.string().min(3).max(500),
  tone: z.string().min(3).max(30),
});

/** Creates the organization, its membership, trial subscription and first AI seller. */
export const bootstrapOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => bootstrapSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: existing } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    if (existing) return { organizationId: existing.organization_id, created: false };

    // Creation runs with elevated access because the caller has no membership row yet,
    // so the tenant policies would hide the organization it is creating for itself.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: org, error } = await supabaseAdmin
      .from("organizations")
      .insert({ name: data.businessName, owner_id: userId, onboarding_step: 2 })
      .select("id")
      .single();
    if (error || !org) throw new Error("Não conseguimos criar sua empresa agora.");
    {
      const { notifyPlatformAdmins } = await import("@/lib/notify.server");
      await notifyPlatformAdmins({
        type: "new_organization",
        title: "Nova organização criada",
        message: `A empresa "${data.businessName}" foi criada.`,
        link: "/admin/usuarios",
        entityType: "organization",
        entityId: org.id,
      });
    }

    const { error: memberError } = await supabaseAdmin
      .from("organization_members")
      .insert({ organization_id: org.id, user_id: userId, role: "owner" });
    if (memberError) throw new Error("Não conseguimos vincular sua conta à empresa.");

    await supabaseAdmin.from("business_profiles").insert({
      organization_id: org.id,
      category: data.category,
      what_we_sell: data.whatWeSell,
    });

    await supabaseAdmin.from("ai_agents").insert({
      organization_id: org.id,
      name: "Ana",
      role_title: "Vendedora virtual",
      personality: data.tone,
      objective: "vender",
    });

    const { data: settings } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "trial")
      .maybeSingle();
    const days = Number((settings?.value as { days?: number } | null)?.days ?? 7);
    const trialEnd = new Date(Date.now() + days * 86400000).toISOString();

    // One trial per organization: the dates live in the database, never in the browser.
    await supabaseAdmin.from("subscriptions").insert({
      organization_id: org.id,
      plan_code: "pro",
      status: "trial",
      trial_started_at: new Date().toISOString(),
      trial_ends_at: trialEnd,
    });
    await supabaseAdmin.from("whatsapp_connections").insert({
      organization_id: org.id,
      provider: "evolution_api",
      provider_instance_name: `vendra-${org.id}`,
      status: "not_configured",
    });
    await supabaseAdmin.from("analytics_events").insert([
      { name: "business_created", organization_id: org.id, user_id: userId },
      { name: "trial_started", organization_id: org.id, user_id: userId },
    ]);

    return { organizationId: org.id, created: true };
  });

const stepSchema = z.object({ organizationId: z.string().uuid(), step: z.number().int().min(1).max(7) });

export const setOnboardingStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => stepSchema.parse(data))
  .handler(async ({ data, context }) => {
    const payload: { onboarding_step: number; onboarding_completed_at?: string } = {
      onboarding_step: data.step,
    };
    if (data.step >= 7) payload.onboarding_completed_at = new Date().toISOString();
    const { error } = await context.supabase
      .from("organizations")
      .update(payload)
      .eq("id", data.organizationId);
    if (error) throw new Error("Não conseguimos salvar seu progresso.");
    return { ok: true };
  });

const businessSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(80).optional(),
  category: z.string().max(60).optional(),
  what_we_sell: z.string().max(2000).optional(),
  description: z.string().max(4000).optional(),
  opening_hours: z.string().max(500).optional(),
  location: z.string().max(300).optional(),
  delivery_info: z.string().max(2000).optional(),
  payment_info: z.string().max(2000).optional(),
  warranty_info: z.string().max(2000).optional(),
  policies: z.string().max(4000).optional(),
});

export const saveBusinessProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => businessSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { organizationId, name, ...fields } = data;
    if (name) {
      await context.supabase.from("organizations").update({ name }).eq("id", organizationId);
    }
    const payload: Record<string, string> = {};
    for (const [key, value] of Object.entries(fields)) {
      if (typeof value === "string") payload[key] = value;
    }
    const { error } = await context.supabase
      .from("business_profiles")
      .upsert(
        { organization_id: organizationId, ...payload, updated_at: new Date().toISOString() },
        { onConflict: "organization_id" },
      );
    if (error) throw new Error("Não conseguimos salvar as informações do negócio.");
    return { ok: true };
  });
