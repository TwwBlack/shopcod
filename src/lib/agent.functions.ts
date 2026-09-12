import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const agentSchema = z.object({
  id: z.string().uuid(),
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(40),
  role_title: z.string().min(2).max(80),
  personality: z.enum(["profissional", "amigavel", "consultiva", "persuasiva"]),
  objective: z.enum(["vender", "captar", "agendar", "duvidas", "qualificar"]),
  greeting: z.string().max(500).nullable().default(null),
  custom_instructions: z.string().max(4000).nullable().default(null),
  handoff_rules: z.string().max(2000).nullable().default(null),
  is_active: z.boolean().default(true),
});

export const saveAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => agentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { id, organizationId, ...fields } = data;
    const { error } = await context.supabase
      .from("ai_agents")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("organization_id", organizationId);
    if (error) throw new Error("Não conseguimos salvar as configurações do vendedor.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("analytics_events")
      .insert({ name: "ai_agent_created", organization_id: organizationId });

    return { ok: true };
  });

const orgSchema = z.object({ organizationId: z.string().uuid() });

export const listKnowledge = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => orgSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: entries, error } = await context.supabase
      .from("knowledge_entries")
      .select("*")
      .eq("organization_id", data.organizationId)
      .order("created_at", { ascending: false });
    if (error) throw new Error("Não conseguimos carregar a base de conhecimento.");
    return entries;
  });

const knowledgeSchema = z.object({
  organizationId: z.string().uuid(),
  title: z.string().min(2).max(120),
  content: z.string().min(2).max(4000),
  kind: z.enum(["faq", "politica", "entrega", "pagamento", "garantia", "outro"]).default("faq"),
});

export const addKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => knowledgeSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { organizationId, ...fields } = data;
    const { error } = await context.supabase
      .from("knowledge_entries")
      .insert({ ...fields, organization_id: organizationId });
    if (error) throw new Error("Não conseguimos salvar essa informação.");
    return { ok: true };
  });

export const removeKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid(), organizationId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("knowledge_entries")
      .delete()
      .eq("id", data.id)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos remover essa informação.");
    return { ok: true };
  });
