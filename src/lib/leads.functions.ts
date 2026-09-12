import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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

const leadSchema = z.object({
  id: z.string().uuid().optional(),
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(80),
  phone: z.string().max(30).nullable().default(null),
  email: z.string().email().max(120).nullable().default(null),
  status: z.enum(leadStatusValues).default("novo"),
  tags: z.array(z.string().max(30)).max(10).default([]),
  notes: z.string().max(2000).nullable().default(null),
});

export const saveLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => leadSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { id, organizationId, ...fields } = data;
    if (id) {
      const { error } = await context.supabase
        .from("leads")
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("organization_id", organizationId);
      if (error) throw new Error("Não conseguimos salvar o lead.");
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
