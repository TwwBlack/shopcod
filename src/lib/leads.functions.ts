import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mediaUrlSchema } from "@/lib/media-url";

export const leadStatusValues = [
  "novo",
  "em_atendimento",
  "interessado",
  "quente",
  "aguardando_pagamento",
  "cliente",
  "perdido",
] as const;

export const listLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ organizationId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: leads, error } = await context.supabase
      .from("leads")
      .select("*")
      .eq("organization_id", data.organizationId)
      .order("updated_at", { ascending: false })
      .limit(300);
    if (error) throw new Error("Não conseguimos carregar seus leads agora.");
    return leads;
  });

export const listLeadConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ organizationId: z.string().uuid(), leadId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: conversations, error } = await context.supabase
      .from("conversations")
      .select("id, title, mode, last_message_at")
      .eq("organization_id", data.organizationId)
      .eq("lead_id", data.leadId)
      .order("last_message_at", { ascending: false });
    if (error) throw new Error("Não conseguimos carregar o histórico do cliente.");
    return conversations;
  });

const leadSchema = z.object({
  id: z.string().uuid().optional(),
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(80),
  phone: z.string().max(30).nullable().default(null),
  email: z.string().email().max(120).nullable().default(null),
  status: z.enum(leadStatusValues).default("novo"),
  tags: z.array(z.string().max(30)).max(10).default([]),
  notes: z.string().max(2000).nullable().default(null),
  avatar_url: mediaUrlSchema.nullable().default(null),
});

export const saveLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => leadSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { id, organizationId, ...fields } = data;
    if (id) {
      const { data: before } = await context.supabase
        .from("leads")
        .select("status, name")
        .eq("id", id)
        .eq("organization_id", organizationId)
        .maybeSingle();
      const { error } = await context.supabase
        .from("leads")
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("organization_id", organizationId);
      if (error) throw new Error("Não conseguimos salvar o lead.");
      const statusEvents: Record<string, { type: string; title: string }> = {
        interessado: { type: "lead_interested", title: "Lead interessado" },
        quente: { type: "lead_hot", title: "Lead quente" },
        aguardando_pagamento: { type: "awaiting_payment", title: "Cliente aguardando pagamento" },
      };
      const recovered =
        before?.status === "perdido" && fields.status !== "perdido"
          ? { type: "customer_recovered", title: "Cliente recuperado" }
          : undefined;
      const event =
        before && before.status !== fields.status ? (recovered ?? statusEvents[fields.status]) : undefined;
      if (event) {
        const { notifyOrganization } = await import("@/lib/notify.server");
        await notifyOrganization(organizationId, {
          type: event.type,
          title: event.title,
          message: `${before?.name ?? "Um lead"} mudou de etapa.`,
          link: "/app/leads",
          entityType: `lead_${fields.status}`,
          entityId: `${id}:${Date.now()}`,
        });
      }
      return { id };
    }
    const { data: created, error } = await context.supabase
      .from("leads")
      .insert({ ...fields, organization_id: organizationId, source: "manual" })
      .select("id")
      .single();
    if (error || !created) throw new Error("Não conseguimos salvar o lead.");
    return { id: created.id };
  });

export const deleteLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid(), organizationId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("leads")
      .delete()
      .eq("id", data.id)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos excluir o lead.");
    return { ok: true };
  });

const deleteLeadsSchema = z.object({
  organizationId: z.string().uuid(),
  ids: z.array(z.string().uuid()).min(1).max(200),
});

/**
 * Deletes leads of the caller's organization. Conversations and sales are kept
 * (their lead link becomes empty), preserving commercial and financial history.
 */
export const deleteLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => deleteLeadsSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: removed, error } = await context.supabase
      .from("leads")
      .delete()
      .in("id", data.ids)
      .eq("organization_id", data.organizationId)
      .select("id");
    if (error) throw new Error("Não conseguimos excluir o lead.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("audit_logs").insert({
      organization_id: data.organizationId,
      actor_id: context.userId,
      action: "lead.delete",
      entity: "lead",
      context: { count: removed?.length ?? 0, ids: (removed ?? []).map((r) => r.id) },
    });
    return { deleted: removed?.length ?? 0 };
  });
