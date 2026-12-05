import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { effectiveSubscriptionStatus, subscriptionStatusFilter } from "./subscription-state";

/**
 * Admin panel data. Every function re-checks the admin role server-side with the
 * caller's own session before touching privileged data.
 */
async function assertAdmin(context: { supabase: unknown; userId: string }) {
  const supabase = context.supabase as {
    rpc: (fn: string, args: Record<string, string>) => Promise<{ data: boolean | null }>;
  };
  const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Acesso restrito.");
}

type Admin = Awaited<ReturnType<typeof adminClient>>;
async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const ACTIVE = new Set(["active"]);

export const getAdminMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const supabaseAdmin: Admin = await adminClient();

    const [profiles, subs, orgs, plans, events] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, created_at"),
      supabaseAdmin
        .from("subscriptions")
        .select("organization_id, plan_code, status, trial_ends_at, current_period_end, created_at, updated_at"),
      supabaseAdmin.from("organizations").select("id, blocked_at, created_at"),
      supabaseAdmin.from("plans").select("code, name, price_month_cents"),
      supabaseAdmin
        .from("billing_events")
        .select("id, status, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    const checkedAt = Date.now();
    const subscriptions = (subs.data ?? []).map((sub) => ({ ...sub, status: effectiveSubscriptionStatus(sub, checkedAt) }));
    const organizations = orgs.data ?? [];
    const priceByCode = new Map((plans.data ?? []).map((p) => [p.code, p.price_month_cents]));

    const trialing = subscriptions.filter((s) => s.status === "trial").length;
    const expired = subscriptions.filter((s) => s.status === "expired").length;
    const active = subscriptions.filter((s) => ACTIVE.has(s.status)).length;
    const canceled = subscriptions.filter((s) => s.status === "canceled").length;
    const blocked = organizations.filter((o) => o.blocked_at).length;

    const mrrCents = subscriptions
      .filter((s) => ACTIVE.has(s.status))
      .reduce((total, s) => total + (priceByCode.get(s.plan_code) ?? 0), 0);

    const everTrialed = subscriptions.length;
    const conversion = everTrialed ? Math.round((active / everTrialed) * 100) : 0;

    // Last 30 days, by day, from real rows only.
    const day = (value: string) => value.slice(0, 10);
    const signupsByDay: Record<string, number> = {};
    for (const profile of profiles.data ?? []) {
      const key = day(profile.created_at);
      signupsByDay[key] = (signupsByDay[key] ?? 0) + 1;
    }
    const since = new Date(Date.now() - 29 * 86400000);
    const series = Array.from({ length: 30 }).map((_, index) => {
      const date = new Date(since.getTime() + index * 86400000).toISOString().slice(0, 10);
      return { date, novos: signupsByDay[date] ?? 0 };
    });

    const byPlan = Object.entries(
      subscriptions.reduce<Record<string, number>>((acc, s) => {
        if (!ACTIVE.has(s.status)) return acc;
        acc[s.plan_code] = (acc[s.plan_code] ?? 0) + 1;
        return acc;
      }, {}),
    ).map(([code, total]) => ({
      code,
      name: (plans.data ?? []).find((p) => p.code === code)?.name ?? code,
      total,
    }));

    const webhookErrors = (events.data ?? []).filter((e) => e.status === "failed").length;

    return {
      totals: {
        users: (profiles.data ?? []).length,
        organizations: organizations.length,
        trialing,
        expired,
        active,
        canceled,
        blocked,
        mrrCents,
        conversion,
        webhookErrors,
      },
      series,
      byPlan,
    };
  });

const usersSchema = z.object({
  search: z.string().max(120).optional(),
  status: z.enum(["", "trial", "active", "expired", "canceled", "blocked", "payment_pending", "past_due", "suspended"]).optional(),
  page: z.number().int().min(1).max(500).default(1),
  pageSize: z.number().int().min(5).max(100).default(20),
});

export const listAdminUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => usersSchema.parse(data ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const supabaseAdmin: Admin = await adminClient();

    let query = supabaseAdmin
      .from("profiles")
      .select("id, full_name, email, avatar_url, created_at, last_login_at", { count: "exact" })
      .order("created_at", { ascending: false });

    const search = data.search?.trim();
    if (search) {
      query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
    }

    if (data.status) {
      const eligible = data.status === "blocked"
        ? await supabaseAdmin.from("organizations").select("id").not("blocked_at", "is", null)
        : await supabaseAdmin.from("subscriptions").select("organization_id").or(subscriptionStatusFilter(data.status, new Date().toISOString()));
      if (eligible.error) throw new Error("Não conseguimos filtrar as contas.");
      const eligibleOrgIds = (eligible.data ?? []).map((row) => "id" in row ? row.id : row.organization_id);
      if (!eligibleOrgIds.length) return { rows: [], total: 0, page: data.page, pageSize: data.pageSize };
      const eligibleMembers = await supabaseAdmin.from("organization_members").select("user_id").in("organization_id", eligibleOrgIds);
      if (eligibleMembers.error) throw new Error("Não conseguimos filtrar as contas.");
      const eligibleUserIds = [...new Set((eligibleMembers.data ?? []).map((row) => row.user_id))];
      if (!eligibleUserIds.length) return { rows: [], total: 0, page: data.page, pageSize: data.pageSize };
      query = query.in("id", eligibleUserIds);
    }

    const from = (data.page - 1) * data.pageSize;
    const { data: profiles, count } = await query.range(from, from + data.pageSize - 1);
    const ids = (profiles ?? []).map((p) => p.id);

    const [members, roles] = await Promise.all([
      supabaseAdmin
        .from("organization_members")
        .select("user_id, organization_id, organizations(id, name, blocked_at)")
        .in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
      supabaseAdmin
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
    ]);

    const orgIds = [...new Set((members.data ?? []).map((m) => m.organization_id))];
    const { data: subs } = await supabaseAdmin
      .from("subscriptions")
      .select("organization_id, plan_code, status, trial_started_at, trial_ends_at, current_period_end")
      .in("organization_id", orgIds.length ? orgIds : ["00000000-0000-0000-0000-000000000000"]);

    const { signProfilePhoto } = await import("@/lib/profile-media.server");
    const rows = await Promise.all((profiles ?? []).map(async (profile) => {
      const membership = (members.data ?? []).find((m) => m.user_id === profile.id);
      const org = membership?.organizations as
        | { id: string; name: string; blocked_at: string | null }
        | null
        | undefined;
      const subscription = (subs ?? []).find(
        (s) => s.organization_id === membership?.organization_id,
      );
      const role = (roles.data ?? []).find((r) => r.user_id === profile.id)?.role ?? "user";
      return {
        id: profile.id,
        name: profile.full_name,
        email: profile.email,
        avatarUrl: await signProfilePhoto(supabaseAdmin, profile.avatar_url, profile.id),
        createdAt: profile.created_at,
        lastLoginAt: profile.last_login_at,
        role,
        organizationId: org?.id ?? null,
        organizationName: org?.name ?? null,
        blocked: Boolean(org?.blocked_at),
        plan: subscription?.plan_code ?? null,
        status: subscription ? effectiveSubscriptionStatus(subscription) : null,
        trialStartedAt: subscription?.trial_started_at ?? null,
        trialEndsAt: subscription?.trial_ends_at ?? null,
      };
    }));

    return { rows, total: count ?? rows.length, page: data.page, pageSize: data.pageSize };
  });

export const getAdminUser = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const supabaseAdmin: Admin = await adminClient();

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, email, avatar_url, created_at, last_login_at")
      .eq("id", data.userId)
      .maybeSingle();
    if (!profile) throw new Error("Usuário não encontrado.");

    const { data: membership } = await supabaseAdmin
      .from("organization_members")
      .select("organization_id, role, organizations(id, name, created_at, blocked_at, blocked_reason)")
      .eq("user_id", data.userId)
      .limit(1)
      .maybeSingle();

    const orgId = membership?.organization_id ?? null;
    const [subscription, events, roles] = await Promise.all([
      orgId
        ? supabaseAdmin.from("subscriptions").select("*").eq("organization_id", orgId).maybeSingle()
        : Promise.resolve({ data: null }),
      orgId
        ? supabaseAdmin
            .from("billing_events")
            .select("id, event_type, status, created_at, error")
            .eq("organization_id", orgId)
            .order("created_at", { ascending: false })
            .limit(20)
        : Promise.resolve({ data: [] }),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", data.userId),
    ]);

    const { signProfilePhoto } = await import("@/lib/profile-media.server");
    return {
      profile: { ...profile, avatar_url: await signProfilePhoto(supabaseAdmin, profile.avatar_url, profile.id) },
      organization: (membership?.organizations ?? null) as {
        id: string;
        name: string;
        created_at: string;
        blocked_at: string | null;
        blocked_reason: string | null;
      } | null,
      memberRole: membership?.role ?? null,
      roles: (roles.data ?? []).map((r) => r.role),
      subscription: subscription.data ? { ...subscription.data, status: effectiveSubscriptionStatus(subscription.data) } : null,
      events: events.data ?? [],
    };
  });

const actionSchema = z.object({
  organizationId: z.string().uuid(),
  action: z.enum(["block", "unblock", "extend_trial", "end_trial", "set_plan"]),
  reason: z.string().max(300).optional(),
  days: z.number().int().min(1).max(90).optional(),
  planCode: z.string().min(2).max(20).optional(),
});

/**
 * Controlled administrative actions. These change the SaaS database only —
 * they never claim a payment happened in Cakto.
 */
export const runAdminAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => actionSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const supabaseAdmin: Admin = await adminClient();
    const now = new Date().toISOString();

    if (data.action === "block" || data.action === "unblock") {
      const blocking = data.action === "block";
      const { error } = await supabaseAdmin
        .from("organizations")
        .update({
          blocked_at: blocking ? now : null,
          blocked_reason: blocking ? (data.reason ?? null) : null,
        })
        .eq("id", data.organizationId);
      if (error) throw new Error("Não conseguimos salvar esta ação.");
    }

    if (data.action === "extend_trial") {
      const { data: sub } = await supabaseAdmin
        .from("subscriptions")
        .select("trial_ends_at")
        .eq("organization_id", data.organizationId)
        .maybeSingle();
      const base = sub?.trial_ends_at && new Date(sub.trial_ends_at) > new Date()
        ? new Date(sub.trial_ends_at)
        : new Date();
      const next = new Date(base.getTime() + (data.days ?? 7) * 86400000).toISOString();
      const { error } = await supabaseAdmin
        .from("subscriptions")
        .update({ status: "trial", trial_ends_at: next, updated_at: now })
        .eq("organization_id", data.organizationId);
      if (error) throw new Error("Não conseguimos estender o teste.");
    }

    if (data.action === "end_trial") {
      const { error } = await supabaseAdmin
        .from("subscriptions")
        .update({ status: "expired", trial_ends_at: now, updated_at: now })
        .eq("organization_id", data.organizationId);
      if (error) throw new Error("Não conseguimos encerrar o teste.");
    }

    if (data.action === "set_plan") {
      if (!data.planCode) throw new Error("Escolha um plano.");
      const { error } = await supabaseAdmin
        .from("subscriptions")
        .update({ plan_code: data.planCode, updated_at: now })
        .eq("organization_id", data.organizationId);
      if (error) throw new Error("Não conseguimos alterar o plano.");
    }

    await supabaseAdmin.from("audit_logs").insert({
      organization_id: data.organizationId,
      actor_id: context.userId,
      action: `admin.${data.action}`,
      entity: "organization",
      entity_id: data.organizationId,
      context: { reason: data.reason ?? null, days: data.days ?? null, plan: data.planCode ?? null },
    });

    return { ok: true };
  });

export const listAdminSubscriptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ status: z.enum(["", "trial", "active", "expired", "canceled", "payment_pending", "past_due", "suspended"]).optional() }).parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const supabaseAdmin: Admin = await adminClient();

    let query = supabaseAdmin
      .from("subscriptions")
      .select(
        "organization_id, plan_code, status, billing_period, trial_started_at, trial_ends_at, started_at, current_period_end, provider_subscription_id, provider_customer_id, updated_at, organizations(name)",
      )
      .order("updated_at", { ascending: false })
      .limit(200);
    if (data.status) query = query.or(subscriptionStatusFilter(data.status, new Date().toISOString()));

    const { data: rows } = await query;
    return (rows ?? []).map((row) => ({
      ...row,
      status: effectiveSubscriptionStatus(row),
      organizationName: (row.organizations as { name?: string } | null)?.name ?? "—",
    }));
  });

export const listWebhookEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ status: z.string().max(30).optional(), search: z.string().max(120).optional() }).parse(
      data ?? {},
    ),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const supabaseAdmin: Admin = await adminClient();

    let query = supabaseAdmin
      .from("billing_events")
      .select(
        "id, organization_id, provider, event_type, external_id, status, error, plan_code, billing_period, customer_email, processed_at, created_at, organizations(name)",
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.status) query = query.eq("status", data.status);
    const search = data.search?.trim();
    if (search) query = query.or(`event_type.ilike.%${search}%,external_id.ilike.%${search}%`);

    const { data: rows } = await query;
    return (rows ?? []).map((row) => ({
      ...row,
      organizationName: (row.organizations as { name?: string } | null)?.name ?? null,
    }));
  });

const PROTECTED_EMAILS = ["gustavogames87589@gmail.com", "shopcod87589@gmail.com"];

/**
 * Permanently removes a user. Operational data of organizations they own is
 * removed by cascade; billing_events and audit_logs are kept (organization
 * reference becomes null) with an identity snapshot for legal/financial audit.
 */
export const deleteAdminUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ userId: z.string().uuid(), confirmation: z.literal("EXCLUIR") }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("Você não pode excluir a própria conta por aqui.");
    const supabaseAdmin: Admin = await adminClient();

    const [{ data: profile }, { data: roles }, { data: memberships }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, email, full_name").eq("id", data.userId).maybeSingle(),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", data.userId),
      supabaseAdmin
        .from("organization_members")
        .select("organization_id, role, organizations(id, name, owner_id)")
        .eq("user_id", data.userId),
    ]);
    if (!profile) throw new Error("Usuário não encontrado.");
    if ((roles ?? []).some((r) => r.role === "admin") || PROTECTED_EMAILS.includes(profile.email ?? "")) {
      throw new Error("Esta conta é de administrador da plataforma e não pode ser excluída.");
    }

    const owned = (memberships ?? [])
      .map((m) => m.organizations as { id: string; name: string; owner_id: string } | null)
      .filter((o): o is { id: string; name: string; owner_id: string } => Boolean(o && o.owner_id === data.userId));

    for (const org of owned) {
      // Keep financial history identifiable after the org reference is nulled.
      const { data: events } = await supabaseAdmin
        .from("billing_events")
        .select("id, customer_email")
        .eq("organization_id", org.id);
      for (const event of events ?? []) {
        if (!event.customer_email) {
          await supabaseAdmin.from("billing_events").update({ customer_email: profile.email }).eq("id", event.id);
        }
      }
    }

    await supabaseAdmin.from("audit_logs").insert({
      organization_id: null,
      actor_id: context.userId,
      action: "admin.delete_user",
      entity: "user",
      entity_id: data.userId,
      context: {
        deleted_email: profile.email,
        deleted_name: profile.full_name,
        organizations: owned.map((o) => ({ id: o.id, name: o.name })),
        at: new Date().toISOString(),
      },
    });

    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error("Não conseguimos excluir o usuário.");
    return { ok: true };
  });

// ============= Acesso de cortesia (separado da assinatura paga) =============

export const listPlanGrants = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ organizationId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const supabaseAdmin: Admin = await adminClient();
    const { data: grants } = await supabaseAdmin
      .from("plan_grants")
      .select("*")
      .eq("organization_id", data.organizationId)
      .order("created_at", { ascending: false });
    const ids = [...new Set((grants ?? []).flatMap((g) => [g.granted_by, g.revoked_by]).filter(Boolean))] as string[];
    const { data: people } = ids.length
      ? await supabaseAdmin.from("profiles").select("id, full_name, email").in("id", ids)
      : { data: [] };
    const name = (id: string | null) => {
      const p = (people ?? []).find((x) => x.id === id);
      return p ? p.full_name || p.email : null;
    };
    return (grants ?? []).map((g) => ({ ...g, granted_by_name: name(g.granted_by), revoked_by_name: name(g.revoked_by) }));
  });

const grantSchema = z.object({
  organizationId: z.string().uuid(),
  grantId: z.string().uuid().optional(),
  planCode: z.string().min(2).max(20),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  reason: z.string().trim().min(3).max(300),
  customLimits: z.record(z.string(), z.number().int().min(0).max(1000000)).optional(),
});

/** Creates or edits a courtesy grant. Never touches the paid Cakto subscription. */
export const savePlanGrant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => grantSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (new Date(data.endsAt) <= new Date(data.startsAt)) throw new Error("A data de término precisa ser depois do início.");
    const supabaseAdmin: Admin = await adminClient();
    const { data: plan } = await supabaseAdmin.from("plans").select("code").eq("code", data.planCode).maybeSingle();
    if (!plan) throw new Error("Plano não encontrado.");
    const row = {
      organization_id: data.organizationId,
      plan_code: data.planCode,
      starts_at: data.startsAt,
      ends_at: data.endsAt,
      reason: data.reason,
      custom_limits: data.customLimits && Object.keys(data.customLimits).length ? data.customLimits : null,
      updated_at: new Date().toISOString(),
    };
    let before = null;
    let id = data.grantId;
    if (id) {
      const { data: prev } = await supabaseAdmin.from("plan_grants").select("*").eq("id", id).eq("organization_id", data.organizationId).maybeSingle();
      if (!prev) throw new Error("Acesso não encontrado.");
      if (prev.revoked_at) throw new Error("Este acesso já foi encerrado.");
      before = prev;
      const { error } = await supabaseAdmin.from("plan_grants").update(row).eq("id", id);
      if (error) throw new Error("Não conseguimos salvar o acesso.");
    } else {
      const { data: created, error } = await supabaseAdmin
        .from("plan_grants").insert({ ...row, granted_by: context.userId }).select("id").single();
      if (error || !created) throw new Error("Não conseguimos liberar o acesso.");
      id = created.id;
    }
    await supabaseAdmin.from("audit_logs").insert({
      organization_id: data.organizationId,
      actor_id: context.userId,
      action: data.grantId ? "admin.grant_update" : "admin.grant_create",
      entity: "plan_grant",
      entity_id: id,
      context: { before, after: row },
    });
    return { ok: true, id };
  });

export const revokePlanGrant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ organizationId: z.string().uuid(), grantId: z.string().uuid(), reason: z.string().max(300).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const supabaseAdmin: Admin = await adminClient();
    const now = new Date().toISOString();
    const { data: updated, error } = await supabaseAdmin
      .from("plan_grants")
      .update({ revoked_at: now, revoked_by: context.userId, updated_at: now })
      .eq("id", data.grantId)
      .eq("organization_id", data.organizationId)
      .is("revoked_at", null)
      .select("id");
    if (error || !updated?.length) throw new Error("Não conseguimos encerrar este acesso.");
    await supabaseAdmin.from("audit_logs").insert({
      organization_id: data.organizationId,
      actor_id: context.userId,
      action: "admin.grant_revoke",
      entity: "plan_grant",
      entity_id: data.grantId,
      context: { reason: data.reason ?? null },
    });
    return { ok: true };
  });
