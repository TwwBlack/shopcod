import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FEEDBACK_KINDS, SUPPORT_CATEGORIES, TICKET_STATUSES, kindLabel } from "@/lib/support-catalog";
import { parseSupportAttachment } from "@/lib/support-attachment";
import { effectiveSubscriptionStatus } from "@/lib/subscription-state";

const kindEnum = z.enum(FEEDBACK_KINDS.map((k) => k.value) as [string, ...string[]]);
const statusEnum = z.enum(TICKET_STATUSES.map((s) => s.value) as [string, ...string[]]);
const categoryEnum = z.enum(SUPPORT_CATEGORIES.map((s) => s.value) as [string, ...string[]]);
const BUCKET = "shopcod-media";

async function isAdmin(context: { supabase: unknown; userId: string }) {
  const supabase = context.supabase as {
    rpc: (fn: string, args: Record<string, string>) => Promise<{ data: boolean | null }>;
  };
  const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}
async function assertAdmin(context: { supabase: unknown; userId: string }) {
  if (!(await isAdmin(context))) throw new Error("Acesso restrito.");
}
async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
async function signed(path: string | null) {
  if (!path) return null;
  const { data } = await (await admin()).storage.from(BUCKET).createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

/** Ticket owner or platform admin; returns the ticket. */
async function loadTicketFor(context: { supabase: unknown; userId: string }, id: string) {
  const sb = await admin();
  const { data: t } = await sb.from("support_tickets").select("*").eq("id", id).maybeSingle();
  if (!t) throw new Error("Chamado não encontrado.");
  const staff = await isAdmin(context);
  if (!staff && t.user_id !== context.userId) throw new Error("Chamado não encontrado.");
  return { t, staff, sb };
}

export const getSupportContact = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { data } = await (await admin()).from("app_settings").select("value").eq("key", "support_contact").maybeSingle();
    const v = (data?.value ?? {}) as { email?: string; whatsapp?: string; hours?: string };
    return { email: v.email ?? "", whatsapp: v.whatsapp ?? "", hours: v.hours ?? "" };
  });

export const saveSupportContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      email: z.union([z.literal(""), z.string().trim().email("E-mail inválido.")]),
      whatsapp: z.string().trim().max(30),
      hours: z.string().trim().max(120),
    }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const sb = await admin();
    const { error } = await sb.from("app_settings").upsert({ key: "support_contact", value: data, updated_at: new Date().toISOString() });
    if (error) throw new Error("Não conseguimos salvar o contato.");
    await sb.from("audit_logs").insert({ actor_id: context.userId, action: "admin.support_contact", entity: "app_settings", entity_id: "support_contact", context: data });
    return { ok: true };
  });

export const listMyTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("support_tickets")
      .select("id, kind, category, subject, message, rating, status, admin_reply, replied_at, attachment_path, created_at, updated_at")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Não conseguimos carregar seus chamados.");
    return data ?? [];
  });

export const createTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({
      kind: kindEnum,
      category: categoryEnum.nullable().optional(),
      subject: z.string().trim().min(3, "Escreva um assunto.").max(120),
      message: z.string().trim().min(10, "Conte um pouco mais (mínimo 10 caracteres).").max(4000),
      rating: z.number().int().min(1).max(5).nullable().optional(),
      attachment: z.object({ mime: z.string(), base64: z.string().max(5_000_000) }).nullable().optional(),
    }).parse(data))
  .handler(async ({ data, context }) => {
    if (data.kind === "review" && !data.rating) throw new Error("Escolha uma nota de 1 a 5 estrelas.");
    const image = data.attachment ? parseSupportAttachment(data.attachment) : null;
    const { data: member } = await context.supabase
      .from("organization_members").select("organization_id").eq("user_id", context.userId).limit(1).maybeSingle();
    const { data: row, error } = await context.supabase
      .from("support_tickets")
      .insert({
        user_id: context.userId,
        organization_id: member?.organization_id ?? null,
        kind: data.kind,
        category: data.kind === "support" ? (data.category ?? "other") : null,
        subject: data.subject,
        message: data.message,
        rating: data.kind === "review" ? (data.rating ?? null) : null,
      })
      .select("id")
      .single();
    if (error || !row) throw new Error("Não conseguimos enviar sua mensagem. Tente novamente.");
    if (image) {
      const sb = await admin();
      const path = `support/${context.userId}/${row.id}.${image.extension}`;
      const up = await sb.storage.from(BUCKET).upload(path, image.buffer, { contentType: image.contentType, upsert: true });
      if (up.error) {
        await sb.from("support_tickets").delete().eq("id", row.id);
        throw new Error("Não conseguimos guardar o print. Tente novamente ou envie sem anexo.");
      }
      const saved = await sb.from("support_tickets").update({ attachment_path: path }).eq("id", row.id);
      if (saved.error) {
        await sb.storage.from(BUCKET).remove([path]);
        await sb.from("support_tickets").delete().eq("id", row.id);
        throw new Error("Não conseguimos guardar o print. Tente novamente.");
      }
    }
    const { notifyPlatformAdmins } = await import("@/lib/notify.server");
    await notifyPlatformAdmins({
      type: "support_ticket",
      title: `Novo chamado: ${kindLabel(data.kind)}`,
      message: data.subject,
      link: `/admin/suporte?ticket=${row.id}`,
      entityType: "support_ticket",
      entityId: row.id,
      metadata: { kind: data.kind, rating: data.rating ?? null },
    });
    return { id: row.id };
  });

/** Thread for a ticket. Internal notes only reach admins. */
export const getTicketThread = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { t, staff, sb } = await loadTicketFor(context, data.id);
    let q = sb.from("support_ticket_messages").select("id, from_staff, is_internal, body, created_at").eq("ticket_id", t.id).order("created_at");
    if (!staff) q = q.eq("is_internal", false);
    const { data: msgs, error } = await q;
    if (error) throw new Error("Não conseguimos carregar a conversa.");
    return { attachmentUrl: await signed(t.attachment_path), messages: msgs ?? [] };
  });

/** Customer replies to their own ticket or marks it resolved. */
export const customerTicketAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), reply: z.string().trim().max(4000).optional(), resolve: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { t, sb } = await loadTicketFor(context, data.id);
    if (t.user_id !== context.userId) throw new Error("Chamado não encontrado.");
    if (t.status === "closed") throw new Error("Este chamado está fechado. Abra um novo, se precisar.");
    const now = new Date().toISOString();
    if (data.reply) {
      const { error } = await sb.from("support_ticket_messages").insert({ ticket_id: t.id, author_id: context.userId, body: data.reply });
      if (error) throw new Error("Não conseguimos enviar sua resposta.");
    }
    const status = data.resolve ? "resolved" : data.reply ? "open" : t.status;
    const { error } = await sb.from("support_tickets").update({ status, updated_at: now }).eq("id", t.id);
    if (error) throw new Error("Não conseguimos atualizar o chamado.");
    if (data.reply) {
      const { notifyPlatformAdmins } = await import("@/lib/notify.server");
      await notifyPlatformAdmins({
        type: "support_ticket",
        title: "Cliente respondeu um chamado",
        message: t.subject,
        link: `/admin/suporte?ticket=${t.id}`,
        entityType: "support_ticket_reply",
        entityId: `${t.id}:${now}`,
      });
    }
    return { ok: true };
  });

export const listAdminTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const sb = await admin();
    const { data, error } = await sb
      .from("support_tickets")
      .select("id, user_id, organization_id, kind, category, subject, message, rating, status, admin_reply, replied_at, attachment_path, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(300);
    if (error) throw new Error("Não conseguimos carregar os chamados.");
    const userIds = [...new Set((data ?? []).map((t) => t.user_id))];
    const orgIds = [...new Set((data ?? []).map((t) => t.organization_id).filter(Boolean))] as string[];
    const [profiles, orgs, subs] = await Promise.all([
      userIds.length ? sb.from("profiles").select("id, full_name, email").in("id", userIds) : Promise.resolve({ data: [] as { id: string; full_name: string | null; email: string | null }[] }),
      orgIds.length ? sb.from("organizations").select("id, name").in("id", orgIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
      orgIds.length ? sb.from("subscriptions").select("organization_id, plan_code, status, trial_ends_at, current_period_end").in("organization_id", orgIds) : Promise.resolve({ data: [] }),
    ]);
    const p = new Map((profiles.data ?? []).map((r) => [r.id, r]));
    const o = new Map((orgs.data ?? []).map((r) => [r.id, r.name]));
    const s = new Map((subs.data ?? []).map((r) => [r.organization_id, r]));
    return (data ?? []).map((t) => ({
      ...t,
      user_name: p.get(t.user_id)?.full_name ?? null,
      user_email: p.get(t.user_id)?.email ?? null,
      organization_name: t.organization_id ? (o.get(t.organization_id) ?? null) : null,
      plan_code: t.organization_id ? (s.get(t.organization_id)?.plan_code ?? null) : null,
      subscription_status: t.organization_id && s.get(t.organization_id) ? effectiveSubscriptionStatus(s.get(t.organization_id) as NonNullable<typeof subs.data>[number]) : null,
    }));
  });

export const updateTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({
      id: z.string().uuid(),
      status: statusEnum,
      reply: z.string().trim().max(4000).optional(),
      internalNote: z.string().trim().max(4000).optional(),
    }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const sb = await admin();
    const { data: ticket } = await sb.from("support_tickets").select("id, organization_id, user_id, subject").eq("id", data.id).maybeSingle();
    if (!ticket) throw new Error("Chamado não encontrado.");
    const now = new Date().toISOString();
    const messages = [
      ...(data.reply ? [{ ticket_id: data.id, author_id: context.userId, from_staff: true, is_internal: false, body: data.reply }] : []),
      ...(data.internalNote ? [{ ticket_id: data.id, author_id: context.userId, from_staff: true, is_internal: true, body: data.internalNote }] : []),
    ];
    if (messages.length) {
      const { error } = await sb.from("support_ticket_messages").insert(messages);
      if (error) throw new Error("Não conseguimos salvar as mensagens.");
    }
    const { error } = await sb.from("support_tickets").update({
      status: data.status,
      updated_at: now,
      ...(data.reply ? { admin_reply: data.reply, replied_at: now } : {}),
    }).eq("id", data.id);
    if (error) throw new Error("Não conseguimos salvar.");
    await sb.from("audit_logs").insert({
      actor_id: context.userId,
      organization_id: ticket.organization_id,
      action: "admin.update_ticket",
      entity: "support_ticket",
      entity_id: data.id,
      context: { status: data.status, replied: Boolean(data.reply), note: Boolean(data.internalNote) },
    });
    if (data.reply && ticket.organization_id) {
      const { notifyOrganization } = await import("@/lib/notify.server");
      await notifyOrganization(ticket.organization_id, {
        type: "support_reply",
        title: "Seu chamado foi respondido",
        message: ticket.subject,
        link: "/app/suporte",
        entityType: "support_reply",
        entityId: `${data.id}:${now}`,
      });
    }
    return { ok: true };
  });
