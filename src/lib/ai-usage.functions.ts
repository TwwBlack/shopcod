import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const DEFAULT_LIMIT_MESSAGE =
  "Nosso atendimento está temporariamente offline. Voltaremos a responder em breve.";

const month = () => new Date().toISOString().slice(0, 7) + "-01";
const nextReset = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString();
};

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
async function daily(org: string | null) {
  const db = await admin();
  const { data, error } = await db.rpc("ai_usage_daily" as never, { _org: org, _month: month() } as never);
  if (error) throw new Error("Não foi possível ler o consumo. A migration 0018 foi aplicada?");
  const rows = (data ?? []) as { day: number; total: number }[];
  return Array.from({ length: new Date().getUTCDate() }, (_, i) =>
    Number(rows.find((r) => r.day === i + 1)?.total ?? 0),
  );
}
async function assertMember(userId: string, organizationId: string) {
  const db = await admin();
  const { data } = await db.from("organization_members").select("id")
    .eq("organization_id", organizationId).eq("user_id", userId).limit(1);
  if (!data?.length) throw new Error("Acesso restrito.");
}
async function assertAdmin(userId: string) {
  const db = await admin();
  const { data } = await db.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Acesso restrito.");
}

export const getMyAiUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ organizationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(context.userId, data.organizationId);
    const { getEntitlements } = await import("@/lib/entitlements.server");
    const e = await getEntitlements(data.organizationId);
    const db = await admin();
    const { data: org } = await db.from("organizations").select("ai_limit_message" as "name")
      .eq("id", data.organizationId).maybeSingle();
    return {
      plan: e.planName,
      used: e.usage["mensagens_ia"] ?? 0,
      limit: e.limits["mensagens_ia"] ?? 0,
      resetsAt: nextReset(),
      days: await daily(data.organizationId),
      message: (org as { ai_limit_message?: string | null } | null)?.ai_limit_message ?? DEFAULT_LIMIT_MESSAGE,
    };
  });

export const saveLimitMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ organizationId: z.string().uuid(), message: z.string().trim().min(5).max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(context.userId, data.organizationId);
    const db = await admin();
    const { error } = await db.from("organizations")
      .update({ ai_limit_message: data.message } as never).eq("id", data.organizationId);
    if (error) throw new Error("Não foi possível salvar a mensagem.");
    return { ok: true };
  });

export const getAdminAiUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const db = await admin();
    const [orgs, plans, usage] = await Promise.all([
      db.from("organizations").select("id, name").order("name").limit(1000),
      db.from("plans").select("code, name, limits").eq("is_active", true).order("sort_order"),
      db.rpc("ai_usage" as never, { _month: month() } as never),
    ]);
    const { getEntitlements } = await import("@/lib/entitlements.server");
    const used = (usage.data ?? []) as { organization_id: string; total: number }[];
    const clients: { id: string; name: string; plan: string | null; used: number; limit: number }[] = [];
    const list = orgs.data ?? [];
    // Em lotes, para não abrir centenas de consultas de uma vez.
    for (let i = 0; i < list.length; i += 10) {
      clients.push(...(await Promise.all(list.slice(i, i + 10).map(async (o) => {
        const e = await getEntitlements(o.id);
        return { id: o.id, name: o.name, plan: e.planName,
          used: Number(used.find((u) => u.organization_id === o.id)?.total ?? 0),
          limit: e.limits["mensagens_ia"] ?? 0 };
      }))));
    }
    return {
      clients: clients.sort((a, b) => b.used - a.used),
      total: used.reduce((s, u) => s + Number(u.total), 0),
      days: await daily(null),
      resetsAt: nextReset(),
      plans: (plans.data ?? []).map((p) => {
        const l = p.limits as Record<string, number>;
        return { code: p.code, name: p.name, monthly: l["mensagens_ia"] ?? 0, yearly: l["mensagens_ia_anual"] ?? l["mensagens_ia"] ?? 0 };
      }),
    };
  });

export const savePlanAiLimit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => {
    const n = z.number().int().min(0).max(10_000_000);
    return z.object({ code: z.string().min(1), monthly: n, yearly: n }).parse(d);
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const db = await admin();
    const { data: plan } = await db.from("plans").select("limits").eq("code", data.code).single();
    if (!plan) throw new Error("Plano não encontrado.");
    const { error } = await db.from("plans").update({
      limits: { ...(plan.limits as Record<string, number>), mensagens_ia: data.monthly, mensagens_ia_anual: data.yearly },
    }).eq("code", data.code);
    if (error) throw new Error("Não foi possível salvar o plano.");
    return { ok: true };
  });
