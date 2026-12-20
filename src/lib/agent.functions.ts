import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mediaUrlSchema } from "@/lib/media-url";

const agentSchema = z.object({
  id: z.string().uuid(),
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(40),
  role_title: z.string().min(2).max(80),
  personality: z.enum(["profissional", "amigavel", "consultiva", "persuasiva"]),
  objective: z.enum(["vender", "captar", "agendar", "duvidas", "qualificar"]),
  greeting: z.string().max(500).nullable().default(null),
  custom_instructions: z.string().nullable().default(null),
  handoff_rules: z.string().nullable().default(null),
  avatar_url: mediaUrlSchema.nullable().default(null),
  is_active: z.boolean().default(true),
  adaptive_enabled: z.boolean().default(false),
});

export const saveAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => agentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { id, organizationId, ...fields } = data;
    if (fields.adaptive_enabled) {
      const { assertCapability } = await import("@/lib/entitlements.server");
      await assertCapability(organizationId, "vendedor_adaptativo");
    }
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

const createAgentSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(40),
  role_title: z.string().min(2).max(80).default("Vendedor virtual"),
  personality: z.enum(["profissional", "amigavel", "consultiva", "persuasiva"]).default("amigavel"),
  objective: z.enum(["vender", "captar", "agendar", "duvidas", "qualificar"]).default("vender"),
  avatar_url: mediaUrlSchema.nullable().default(null),
});

/** Creates another AI seller, respecting the "agentes" limit of the current plan. */
export const createAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => createAgentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { organizationId, ...fields } = data;

    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(organizationId);
    const { assertWithinLimit } = await import("@/lib/entitlements.server");
    await assertWithinLimit(organizationId, "agentes");

    // Tenant isolation is enforced by RLS: the insert only succeeds for a member.
    const { data: created, error } = await context.supabase
      .from("ai_agents")
      .insert({ ...fields, organization_id: organizationId })
      .select("id")
      .single();
    if (error || !created) throw new Error("Não conseguimos criar o vendedor agora.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("analytics_events")
      .insert({ name: "ai_agent_created", organization_id: organizationId });

    return { id: created.id };
  });

export const setAgentActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        organizationId: z.string().uuid(),
        is_active: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("ai_agents")
      .update({ is_active: data.is_active, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos atualizar esse vendedor.");
    return { ok: true };
  });

export const deleteAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid(), organizationId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { count } = await context.supabase
      .from("ai_agents")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", data.organizationId);
    if ((count ?? 0) <= 1) {
      throw new Error("Sua conta precisa ter pelo menos um vendedor. Edite este em vez de excluir.");
    }

    const { error } = await context.supabase
      .from("ai_agents")
      .delete()
      .eq("id", data.id)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos excluir esse vendedor.");
    return { ok: true };
  });
