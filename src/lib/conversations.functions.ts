import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const orgSchema = z.object({ organizationId: z.string().uuid() });

export const listConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => orgSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("conversations")
      .select("*, leads(id, name, status, tags, phone, notes)")
      .eq("organization_id", data.organizationId)
      .order("last_message_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("Não conseguimos carregar suas conversas agora.");
    return rows;
  });

export const getConversation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ conversationId: z.string().uuid(), organizationId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const [conversation, messages] = await Promise.all([
      context.supabase
        .from("conversations")
        .select("*, leads(*)")
        .eq("id", data.conversationId)
        .eq("organization_id", data.organizationId)
        .maybeSingle(),
      context.supabase
        .from("conversation_messages")
        .select("*")
        .eq("conversation_id", data.conversationId)
        .order("created_at"),
    ]);
    if (!conversation.data) throw new Error("Conversa não encontrada.");
    return { conversation: conversation.data, messages: messages.data ?? [] };
  });

export const startSimulation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => orgSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(data.organizationId);
    // Every conversation started in the month counts against the plan.
    const { assertWithinLimit } = await import("@/lib/entitlements.server");
    await assertWithinLimit(data.organizationId, "conversas_mes");

    const { data: agent } = await context.supabase
      .from("ai_agents")
      .select("id")
      .eq("organization_id", data.organizationId)
      .eq("is_active", true)
      .order("created_at")
      .limit(1)
      .maybeSingle();

    const { data: conversation, error } = await context.supabase
      .from("conversations")
      .insert({
        organization_id: data.organizationId,
        agent_id: agent?.id ?? null,
        channel: "simulacao",
        is_simulation: true,
        title: "Simulação de atendimento",
      })
      .select("id")
      .single();
    if (error || !conversation) throw new Error("Não conseguimos abrir a simulação.");
    return { conversationId: conversation.id };
  });

const sendSchema = z.object({
  organizationId: z.string().uuid(),
  conversationId: z.string().uuid(),
  message: z.string().min(1).max(2000),
});

/**
 * Runs a simulated customer message through the configured AI seller.
 * Nothing is sent to WhatsApp here — every message is flagged as simulated.
 */
export const sendSimulatedMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => sendSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(data.organizationId);

    const { supabase, organizationId } = {
      supabase: context.supabase,
      organizationId: data.organizationId,
    };

    const { data: conversation } = await supabase
      .from("conversations")
      .select("id, mode, is_simulation")
      .eq("id", data.conversationId)
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (!conversation) throw new Error("Conversa não encontrada.");

    await supabase.from("conversation_messages").insert({
      organization_id: organizationId,
      conversation_id: data.conversationId,
      author: "customer",
      content: data.message,
      is_simulated: conversation.is_simulation,
    });
    await supabase
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", data.conversationId);

    if (conversation.mode !== "ai") {
      return { status: "human" as const, reply: null };
    }

    const [agentRes, businessRes, productsRes, knowledgeRes, orgRes, historyRes] =
      await Promise.all([
        supabase
          .from("ai_agents")
          .select("*")
          .eq("organization_id", organizationId)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("business_profiles")
          .select("*")
          .eq("organization_id", organizationId)
          .maybeSingle(),
        supabase
          .from("products")
          .select(
            "name, description, price_cents, promo_price_cents, payment_link, is_available, category, extra_info",
          )
          .eq("organization_id", organizationId)
          .eq("status", "active")
          .limit(50),
        supabase
          .from("knowledge_entries")
          .select("title, content")
          .eq("organization_id", organizationId)
          .limit(50),
        supabase.from("organizations").select("name").eq("id", organizationId).maybeSingle(),
        supabase
          .from("conversation_messages")
          .select("author, content")
          .eq("conversation_id", data.conversationId)
          .order("created_at")
          .limit(30),
      ]);

    if (!agentRes.data) throw new Error("Configure seu vendedor antes de testar.");

    const { buildSystemPrompt } = await import("@/lib/ai/prompt.server");
    const { generateReply, AIProviderNotConfiguredError } =
      await import("@/lib/ai/provider.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const system = buildSystemPrompt({
      companyName: orgRes.data?.name ?? "a empresa",
      agent: agentRes.data,
      business: businessRes.data,
      products: productsRes.data ?? [],
      knowledge: knowledgeRes.data ?? [],
    });

    try {
      const result = await generateReply([
        { role: "system", content: system },
        ...(historyRes.data ?? []).map((item) => ({
          role: item.author === "customer" ? ("user" as const) : ("assistant" as const),
          content: item.content,
        })),
      ]);

      await supabase.from("conversation_messages").insert({
        organization_id: organizationId,
        conversation_id: data.conversationId,
        author: "ai",
        content: result.text,
        is_simulated: conversation.is_simulation,
      });
      await supabaseAdmin
        .from("usage_records")
        .insert([{ organization_id: organizationId, metric: "ai_respostas", quantity: 1 }]);

      return { status: "ok" as const, reply: result.text };
    } catch (error) {
      const notConfigured = error instanceof AIProviderNotConfiguredError;
      await supabaseAdmin.from("integration_logs").insert({
        organization_id: organizationId,
        integration: "ai",
        level: "error",
        message: notConfigured
          ? "Provedor de IA não configurado"
          : String((error as Error).message),
      });
      throw new Error(
        notConfigured
          ? "O provedor de IA ainda não está configurado. Adicione a chave nas configurações de integrações."
          : (error as Error).message,
      );
    }
  });

export const setConversationMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        organizationId: z.string().uuid(),
        conversationId: z.string().uuid(),
        mode: z.enum(["ai", "human", "paused"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("conversations")
      .update({ mode: data.mode })
      .eq("id", data.conversationId)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos alterar o atendimento.");
    if (data.mode === "human") {
      const { notifyOrganization } = await import("@/lib/notify.server");
      await notifyOrganization(data.organizationId, {
        type: "handoff_human",
        title: "Conversa transferida para atendimento humano",
        message: "Uma conversa saiu da IA e aguarda atendimento.",
        link: "/app/conversas",
        entityType: "conversation_handoff",
        entityId: `${data.conversationId}:${Date.now()}`,
      });
    }
    return { ok: true };
  });

export const sendHumanMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => sendSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: conversation } = await context.supabase
      .from("conversations")
      .select("is_simulation, channel, leads(phone)")
      .eq("id", data.conversationId)
      .eq("organization_id", data.organizationId)
      .maybeSingle();
    if (!conversation) throw new Error("Conversa não encontrada.");
    if (!conversation.is_simulation) {
      const phone = Array.isArray(conversation.leads)
        ? conversation.leads[0]?.phone
        : conversation.leads?.phone;
      if (!phone) throw new Error("Este lead não possui telefone para receber a mensagem.");
      const { sendWhatsAppText } = await import("@/lib/whatsapp.server");
      await sendWhatsAppText(data.organizationId, phone, data.message);
    }
    const { error } = await context.supabase.from("conversation_messages").insert({
      organization_id: data.organizationId,
      conversation_id: data.conversationId,
      author: "human",
      content: data.message,
      is_simulated: conversation.is_simulation,
    });
    if (error) throw new Error("Não conseguimos enviar a mensagem.");
    await context.supabase
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", data.conversationId)
      .eq("organization_id", data.organizationId);
    return { ok: true };
  });

/** Deletes simulation conversations only. Real WhatsApp conversations are never touched. */
export const deleteSimulations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ organizationId: z.string().uuid(), conversationId: z.string().uuid().optional() })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("conversations")
      .delete()
      .eq("organization_id", data.organizationId)
      .eq("is_simulation", true);
    if (data.conversationId) query = query.eq("id", data.conversationId);
    const { data: removed, error } = await query.select("id");
    if (error) throw new Error("Não conseguimos excluir a simulação.");
    if (data.conversationId && !removed?.length) {
      throw new Error("Só conversas de simulação podem ser excluídas.");
    }
    return { removed: removed?.length ?? 0 };
  });

/** Registers a confirmed sale for a real conversation. Only this creates a sale notification. */
export const registerSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        organizationId: z.string().uuid(),
        conversationId: z.string().uuid(),
        productId: z.string().uuid().nullable(),
        amountCents: z.number().int().min(1).max(100000000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: conversation } = await context.supabase
      .from("conversations")
      .select("id, mode, is_simulation, lead_id")
      .eq("id", data.conversationId)
      .eq("organization_id", data.organizationId)
      .maybeSingle();
    if (!conversation) throw new Error("Conversa não encontrada.");
    if (conversation.is_simulation) throw new Error("Simulações não geram vendas.");

    let productName: string | null = null;
    if (data.productId) {
      const { data: product } = await context.supabase
        .from("products")
        .select("name")
        .eq("id", data.productId)
        .eq("organization_id", data.organizationId)
        .maybeSingle();
      if (!product) throw new Error("Produto não encontrado.");
      productName = product.name;
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const source = conversation.mode === "ai" ? "ai" : "human";
    const { data: sale, error } = await supabaseAdmin
      .from("sales")
      .insert({
        organization_id: data.organizationId,
        conversation_id: conversation.id,
        lead_id: conversation.lead_id,
        product_id: data.productId,
        product_name: productName,
        amount_cents: data.amountCents,
        source,
        confirmed_by: context.userId,
      })
      .select("id, confirmed_at")
      .single();
    if (error || !sale) throw new Error("Não conseguimos registrar a venda.");

    if (conversation.lead_id) {
      await context.supabase
        .from("leads")
        .update({ status: "cliente", updated_at: new Date().toISOString() })
        .eq("id", conversation.lead_id)
        .eq("organization_id", data.organizationId);
    }

    if (source === "ai") {
      const { notifyOrganization } = await import("@/lib/notify.server");
      const { formatBRL } = await import("@/lib/format");
      await notifyOrganization(data.organizationId, {
        type: "ai_sale",
        title: "🎉 Nova venda realizada!",
        message: `Seu Vendedor IA registrou uma venda de ${formatBRL(data.amountCents)}${productName ? ` — ${productName}` : ""}.`,
        link: "/app/conversas",
        entityType: "sale",
        entityId: sale.id,
        metadata: { amount_cents: data.amountCents, product: productName, confirmed_at: sale.confirmed_at },
      });
    }
    return { id: sale.id, source };
  });
