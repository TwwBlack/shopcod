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
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (!conversation.data || conversation.error) throw new Error("Conversa não encontrada.");
    if (messages.error) throw new Error("Não conseguimos carregar o histórico.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const withMediaUrls = await Promise.all(
      (messages.data ?? []).reverse().map(async (item) => {
        if (!item.media_path) return { ...item, signed_media_url: null };
        const { data: signed } = await supabaseAdmin.storage
          .from("shopcod-media")
          .createSignedUrl(item.media_path, 300);
        return { ...item, signed_media_url: signed?.signedUrl ?? null };
      }),
    );
    return { conversation: conversation.data, messages: withMediaUrls };
  });

export const startSimulation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => orgSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(data.organizationId);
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

const simulatedMessageSchema = z.object({
  organizationId: z.string().uuid(),
  conversationId: z.string().uuid(),
  message: z.string().max(2000).default(""),
  media: z.object({
    kind: z.enum(["audio", "image", "video"]),
    dataUrl: z.string().max(23_000_000),
  }).optional(),
}).refine((value) => value.message.trim().length > 0 || Boolean(value.media), {
  message: "Escreva uma mensagem ou escolha uma mídia.",
});

/**
 * Runs the same real seller pipeline used by WhatsApp. Test conversations stay
 * explicitly marked as simulations and never send anything to a customer.
 */
export const sendSimulatedMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => simulatedMessageSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(data.organizationId);

    // RLS verifies membership before the shared processor does privileged work.
    const { data: conversation } = await context.supabase
      .from("conversations")
      .select("id")
      .eq("id", data.conversationId)
      .eq("organization_id", data.organizationId)
      .eq("is_simulation", true)
      .maybeSingle();
    if (!conversation) throw new Error("Conversa de teste não encontrada.");

    const { processSellerMessage } = await import("@/lib/seller.server");
    return processSellerMessage({
      organizationId: data.organizationId,
      conversationId: data.conversationId,
      message: data.message,
      ...(data.media ? { media: data.media } : {}),
    });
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
    // Grava antes de enviar, para o aviso do WhatsApp reconhecer que é a mesma mensagem.
    const { data: saved, error } = await context.supabase
      .from("conversation_messages")
      .insert({
        organization_id: data.organizationId,
        conversation_id: data.conversationId,
        author: "human",
        direction: "outgoing",
        content: data.message,
        is_simulated: conversation.is_simulation,
      })
      .select("id")
      .single();
    if (error || !saved) throw new Error("Não conseguimos enviar a mensagem.");
    if (!conversation.is_simulation) {
      try {
        const phone = Array.isArray(conversation.leads)
          ? conversation.leads[0]?.phone
          : conversation.leads?.phone;
        if (!phone) throw new Error("Este lead não possui telefone para receber a mensagem.");
        const { sendWhatsAppText } = await import("@/lib/whatsapp.server");
        await sendWhatsAppText(data.organizationId, phone, data.message);
      } catch (sendError) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("conversation_messages").delete().eq("id", saved.id);
        throw sendError;
      }
    }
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
    let targetQuery = context.supabase
      .from("conversations")
      .select("id")
      .eq("organization_id", data.organizationId)
      .eq("is_simulation", true);
    if (data.conversationId) targetQuery = targetQuery.eq("id", data.conversationId);
    const { data: targets, error: targetError } = await targetQuery.limit(100);
    if (targetError) throw new Error("Não conseguimos localizar a simulação.");
    if (data.conversationId && !targets?.length) {
      throw new Error("Só conversas de simulação podem ser excluídas.");
    }
    if (!targets?.length) return { removed: 0 };

    const ids = targets.map((item) => item.id);
    const { data: media } = await context.supabase
      .from("conversation_messages")
      .select("media_path")
      .in("conversation_id", ids)
      .not("media_path", "is", null)
      .limit(1000);
    const paths = (media ?? []).map((item) => item.media_path).filter((path): path is string => Boolean(path?.startsWith(`${data.organizationId}/conversation/`)));
    if (paths.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: storageError } = await supabaseAdmin.storage.from("shopcod-media").remove(paths);
      if (storageError) throw new Error("Não conseguimos remover os arquivos da simulação. Tente novamente.");
    }

    const { error } = await context.supabase.from("conversations").delete().in("id", ids);
    if (error) throw new Error("Não conseguimos excluir a simulação.");
    return { removed: ids.length };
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
