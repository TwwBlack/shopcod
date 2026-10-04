import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FEEDBACK_KINDS, TICKET_STATUSES, kindLabel } from "@/lib/support-catalog";

const kindEnum = z.enum(FEEDBACK_KINDS.map((k) => k.value) as [string, ...string[]]);
const statusEnum = z.enum(TICKET_STATUSES.map((s) => s.value) as [string, ...string[]]);

async function assertAdmin(context: { supabase: unknown; userId: string }) {
  const supabase = context.supabase as {
    rpc: (fn: string, args: Record<string, string>) => Promise<{ data: boolean | null }>;
  };
  const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Acesso restrito.");
}

export const listMyTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("support_tickets")
      .select("id, kind, subject, message, rating, status, admin_reply, replied_at, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Não conseguimos carregar suas mensagens.");
    return data ?? [];
  });

export const createTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        kind: kindEnum,
        subject: z.string().trim().min(3, "Escreva um assunto.").max(120),
        message: z.string().trim().min(10, "Conte um pouco mais (mínimo 10 caracteres).").max(4000),
        rating: z.number().int().min(1).max(5).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    if (data.kind === "review" && !data.rating) throw new Error("Escolha uma nota de 1 a 5 estrelas.");
    const { data: member } = await context.supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", context.userId)
      .limit(1)
      .maybeSingle();
    const { data: row, error } = await context.supabase
      .from("support_tickets")
      .insert({
        user_id: context.userId,
        organization_id: member?.organization_id ?? null,
        kind: data.kind,
        subject: data.subject,
        message: data.message,
        rating: data.kind === "review" ? (data.rating ?? null) : null,
      })
      .select("id")
      .single();
    if (error || !row) throw new Error("Não conseguimos enviar sua mensagem. Tente novamente.");
    const { notifyPlatformAdmins } = await import("@/lib/notify.server");
    await notifyPlatformAdmins({
      type: "support_ticket",
      title: `Nova mensagem: ${kindLabel(data.kind)}`,
      message: data.subject,
      link: `/admin/suporte?ticket=${row.id}`,
      entityType: "support_ticket",
      entityId: row.id,
      metadata: { kind: data.kind, rating: data.rating ?? null },
    });
    return { id: row.id };
  });

export const listAdminTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("support_tickets")
      .select("id, user_id, organization_id, kind, subject, message, rating, status, admin_reply, replied_at, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Não conseguimos carregar as mensagens.");
    const userIds = [...new Set((data ?? []).map((t) => t.user_id))];
    const orgIds = [...new Set((data ?? []).map((t) => t.organization_id).filter(Boolean))] as string[];
    const [profiles, orgs] = await Promise.all([
      userIds.length
        ? supabaseAdmin.from("profiles").select("id, full_name, email").in("id", userIds)
        : Promise.resolve({ data: [] as { id: string; full_name: string | null; email: string | null }[] }),
      orgIds.length
        ? supabaseAdmin.from("organizations").select("id, name").in("id", orgIds)
        : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    ]);
    const p = new Map((profiles.data ?? []).map((r) => [r.id, r]));
    const o = new Map((orgs.data ?? []).map((r) => [r.id, r.name]));
    return (data ?? []).map((t) => ({
      ...t,
      user_name: p.get(t.user_id)?.full_name ?? null,
      user_email: p.get(t.user_id)?.email ?? null,
      organization_name: t.organization_id ? (o.get(t.organization_id) ?? null) : null,
    }));
  });

export const updateTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: statusEnum,
        reply: z.string().trim().max(4000).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ticket } = await supabaseAdmin
      .from("support_tickets")
      .select("id, organization_id, subject, admin_reply")
      .eq("id", data.id)
      .maybeSingle();
    if (!ticket) throw new Error("Mensagem não encontrada.");
    const now = new Date().toISOString();
    const newReply = data.reply && data.reply !== ticket.admin_reply ? data.reply : undefined;
    const { error } = await supabaseAdmin
      .from("support_tickets")
      .update({
        status: data.status,
        updated_at: now,
        ...(newReply ? { admin_reply: newReply, replied_at: now } : {}),
      })
      .eq("id", data.id);
    if (error) throw new Error("Não conseguimos salvar.");
    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      organization_id: ticket.organization_id,
      action: "admin.update_ticket",
      entity: "support_ticket",
      entity_id: data.id,
      context: { status: data.status, replied: Boolean(newReply) },
    });
    if (newReply && ticket.organization_id) {
      const { notifyOrganization } = await import("@/lib/notify.server");
      await notifyOrganization(ticket.organization_id, {
        type: "support_reply",
        title: "Sua mensagem foi respondida",
        message: ticket.subject,
        link: "/app/suporte",
        entityType: "support_reply",
        entityId: `${data.id}:${now}`,
      });
    }
    return { ok: true };
  });
