import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { IncomingMediaKind } from "@/lib/multimodal";

export type SellerMediaInput = {
  kind: IncomingMediaKind;
  dataUrl: string;
};

export type SellerMessageInput = {
  organizationId: string;
  conversationId: string;
  message?: string;
  media?: SellerMediaInput;
  externalId?: string;
};

export type SellerMessageResult = {
  status: "ok" | "human" | "duplicate" | "limit_reached";
  reply: string | null;
  incomingMessageId: string | null;
  transcription?: string;
  outgoingMessageIds?: string[];
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Não conseguimos processar a mensagem agora.";
}

async function refreshSummary(organizationId: string, conversationId: string) {
  const { count } = await supabaseAdmin
    .from("conversation_messages")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId);
  const { data: conversation } = await supabaseAdmin
    .from("conversations")
    .select("summary, summary_message_count")
    .eq("id", conversationId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (!conversation) return;

  const { shouldRefreshSummary } = await import("@/lib/seller-memory");
  const total = count ?? 0;
  if (!shouldRefreshSummary(total, conversation.summary_message_count)) return;

  const { data: rows } = await supabaseAdmin
    .from("conversation_messages")
    .select("author, content, transcription, message_type")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(24);
  const recent = (rows ?? []).reverse();
  if (!recent.length) return;

  const transcript = recent
    .map((item) => {
      const author =
        item.author === "customer" ? "Cliente" : item.author === "ai" ? "Vendedor" : "Equipe";
      const content =
        item.message_type === "audio" && item.transcription
          ? `${item.content}\nTranscrição: ${item.transcription}`
          : item.content;
      return `${author}: ${content}`;
    })
    .join("\n");

  const { generateReply } = await import("@/lib/ai/provider.server");
  const result = await generateReply([
    {
      role: "system",
      content: `Resuma o atendimento para permitir sua continuidade depois de horas ou dias.
Inclua somente fatos já ditos: produtos de interesse, preços mencionados, preferências, dúvidas, objeções, informações fornecidas, perguntas pendentes e próximos passos.
Não infira dados pessoais, não rotule personalidade e não invente nada. Escreva no máximo 180 palavras em português.`,
    },
    {
      role: "user",
      content: `Resumo anterior:\n${conversation.summary ?? "Ainda não existe."}\n\nMensagens recentes:\n${transcript}`,
    },
  ]);

  await supabaseAdmin
    .from("usage_records")
    .insert({ organization_id: organizationId, metric: "ai_resumos", quantity: 1 });

  await supabaseAdmin
    .from("conversations")
    .update({ summary: result.text, summary_message_count: total })
    .eq("id", conversationId)
    .eq("organization_id", organizationId);
}

/**
 * Shared real seller pipeline for test conversations and WhatsApp text messages.
 * Callers authenticate the user or verify the provider webhook before invoking it.
 */
export async function processSellerMessage(
  input: SellerMessageInput,
): Promise<SellerMessageResult> {
  const token = crypto.randomUUID();
  const { data: claimed, error } = await supabaseAdmin.rpc("claim_seller_conversation", {
    p_organization_id: input.organizationId,
    p_conversation_id: input.conversationId,
    p_token: token,
  });
  if (error || !claimed)
    throw new Error(
      "Esta conversa já está processando uma mensagem. Tente novamente em instantes.",
    );
  try {
    return await processClaimedSellerMessage(input);
  } finally {
    await supabaseAdmin.rpc("release_seller_conversation", {
      p_organization_id: input.organizationId,
      p_conversation_id: input.conversationId,
      p_token: token,
    });
  }
}

async function processClaimedSellerMessage(
  input: SellerMessageInput,
): Promise<SellerMessageResult> {
  const text = input.message?.trim() ?? "";
  if (!text && !input.media) throw new Error("Escreva uma mensagem ou escolha uma mídia.");

  const { requireActiveAccess } = await import("@/lib/access.server");
  await requireActiveAccess(input.organizationId);

  if (input.externalId) {
    const { data: existing } = await supabaseAdmin
      .from("conversation_messages")
      .select("id")
      .eq("organization_id", input.organizationId)
      .eq("external_id", input.externalId)
      .maybeSingle();
    if (existing) return { status: "duplicate", reply: null, incomingMessageId: existing.id };
  }

  const { data: conversation } = await supabaseAdmin
    .from("conversations")
    .select(
      "id, organization_id, agent_id, lead_id, mode, is_simulation, summary, summary_message_count, communication_preferences",
    )
    .eq("id", input.conversationId)
    .eq("organization_id", input.organizationId)
    .maybeSingle();
  if (!conversation) throw new Error("Conversa não encontrada.");

  const { getEntitlements } = await import("@/lib/entitlements.server");
  const entitlements = await getEntitlements(input.organizationId);
  if (!entitlements.capabilities.includes("memoria_conversas")) {
    throw new Error("A memória de conversas não está disponível no plano atual.");
  }
  if (input.media && !entitlements.capabilities.includes("multimodal")) {
    throw new Error("O envio de mídias no teste não está disponível no plano atual.");
  }

  let agentQuery = supabaseAdmin
    .from("ai_agents")
    .select("*")
    .eq("organization_id", input.organizationId)
    .eq("is_active", true);
  if (conversation.agent_id) agentQuery = agentQuery.eq("id", conversation.agent_id);
  const { data: agent } = await agentQuery.order("created_at").limit(1).maybeSingle();
  if (!agent) throw new Error("Configure e ative seu vendedor antes de testar.");

  let parsedMedia: import("@/lib/multimodal.server").ParsedMedia | null = null;
  if (input.media) {
    const { parseMediaDataUrl } = await import("@/lib/multimodal.server");
    parsedMedia = parseMediaDataUrl(input.media.dataUrl, input.media.kind);
  }

  const fallbackContent =
    input.media?.kind === "audio"
      ? "Áudio enviado pelo cliente."
      : input.media?.kind === "image"
        ? "Imagem enviada pelo cliente."
        : input.media?.kind === "video"
          ? "Vídeo enviado pelo cliente."
          : "";

  const { data: incoming, error: incomingError } = await supabaseAdmin
    .from("conversation_messages")
    .insert({
      organization_id: input.organizationId,
      conversation_id: input.conversationId,
      agent_id: agent.id,
      lead_id: conversation.lead_id,
      author: "customer",
      direction: "incoming",
      message_type: input.media?.kind ?? "text",
      processing_status: "processing",
      content: text || fallbackContent,
      is_simulated: conversation.is_simulation,
      external_id: input.externalId ?? null,
      media_mime_type: parsedMedia?.mimeType ?? null,
      media_size_bytes: parsedMedia?.sizeBytes ?? null,
      status_updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (incomingError?.code === "23505") {
    return { status: "duplicate", reply: null, incomingMessageId: null };
  }
  if (incomingError || !incoming) throw new Error("Não conseguimos salvar a mensagem.");

  const { data: convNotice } = await supabaseAdmin
    .from("conversations")
    .select("limit_notice_at")
    .eq("id", input.conversationId)
    .single();
  const { getEntitlements: getEnt } = await import("@/lib/entitlements.server");
  const entNow = await getEnt(input.organizationId);
  const aiLimit = Number(entNow.limits["respostas_ia_mes"] ?? 0);
  const aiUsed = await countAiUsageThisMonth(input.organizationId);
  if (!(aiLimit > 0 && aiUsed < aiLimit)) {
    const today = new Date().toISOString().slice(0, 10);
    const noticeAlreadySent = convNotice?.limit_notice_at?.slice(0, 10) === today;
    const noticeText = agent.limit_reached_message?.trim();
    if (!noticeText || noticeAlreadySent) {
      return { status: "limit_reached", reply: null, incomingMessageId: incoming.id } as SellerMessageResult;
    }
    const { data: notice, error: noticeError } = await supabaseAdmin
      .from("conversation_messages")
      .insert({
        organization_id: input.organizationId,
        conversation_id: input.conversationId,
        agent_id: agent.id,
        lead_id: conversation.lead_id,
        author: "ai",
        direction: "outgoing",
        message_type: "text",
        processing_status: "processed",
        response_message_id: incoming.id,
        content: noticeText,
        is_simulated: conversation.is_simulation,
        provider_status: "processed",
        status_updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (noticeError || !notice) throw new Error("Não conseguimos salvar o aviso de limite.");
    await supabaseAdmin
      .from("conversations")
      .update({ limit_notice_at: new Date().toISOString() })
      .eq("id", input.conversationId)
      .eq("organization_id", input.organizationId);
    return {
      status: "ok",
      reply: noticeText,
      incomingMessageId: incoming.id,
      outgoingMessageIds: [notice.id],
    } as SellerMessageResult;
  }

  try {
    let transcription: string | undefined;
    let mediaPath: string | null = null;

    if (input.media && parsedMedia) {
      mediaPath = `${input.organizationId}/conversation/${input.conversationId}/${incoming.id}.${parsedMedia.extension}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from("shopcod-media")
        .upload(mediaPath, parsedMedia.bytes, { contentType: parsedMedia.mimeType, upsert: false });
      if (uploadError) throw new Error("Não conseguimos salvar a mídia enviada.");

      if (input.media.kind === "audio") {
        const { transcribeAudioFile } = await import("@/lib/ai/provider.server");
        transcription = await transcribeAudioFile(
          parsedMedia.bytes,
          parsedMedia.mimeType,
          `${incoming.id}.${parsedMedia.extension}`,
        );
      }

      const { error: mediaUpdateError } = await supabaseAdmin
        .from("conversation_messages")
        .update({
          media_path: mediaPath,
          transcription: transcription ?? null,
          content:
            input.media.kind === "audio" && transcription && !text
              ? `Áudio transcrito: ${transcription}`
              : text || fallbackContent,
        })
        .eq("id", incoming.id)
        .eq("organization_id", input.organizationId);
      if (mediaUpdateError) throw new Error("Não conseguimos concluir o processamento da mídia.");
    }

    await supabaseAdmin
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", input.conversationId)
      .eq("organization_id", input.organizationId);

    if (conversation.mode !== "ai") {
      await supabaseAdmin
        .from("conversation_messages")
        .update({ processing_status: "processed", status_updated_at: new Date().toISOString() })
        .eq("id", incoming.id);
      return {
        status: "human",
        reply: null,
        incomingMessageId: incoming.id,
        ...(transcription ? { transcription } : {}),
      };
    }

    const [businessRes, productsRes, knowledgeRes, orgRes, historyRes] = await Promise.all([
      supabaseAdmin
        .from("business_profiles")
        .select("*")
        .eq("organization_id", input.organizationId)
        .maybeSingle(),
      supabaseAdmin
        .from("products")
        .select(
          "id, name, description, price_cents, promo_price_cents, payment_link, is_available, status, category, extra_info",
        )
        .eq("organization_id", input.organizationId)
        .limit(50),
      supabaseAdmin
        .from("knowledge_entries")
        .select("title, content")
        .eq("organization_id", input.organizationId)
        .limit(50),
      supabaseAdmin
        .from("organizations")
        .select("name")
        .eq("id", input.organizationId)
        .maybeSingle(),
      supabaseAdmin
        .from("conversation_messages")
        .select("id, author, content, message_type, transcription")
        .eq("conversation_id", input.conversationId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(20),
    ]);

    if (productsRes.error) {
      throw new Error(
        "Não conseguimos consultar o catálogo agora. Não confirme disponibilidade de produto até a consulta funcionar.",
      );
    }

    const history = (historyRes.data ?? []).reverse();
    const { buildAdaptiveInstruction, deriveCommunicationPreferences, resolveAdaptiveMode } =
      await import("@/lib/seller-memory");
    const adaptiveMode = resolveAdaptiveMode(entitlements.capabilities, agent.adaptive_enabled);
    const preferences = deriveCommunicationPreferences(
      history
        .filter((item) => item.author === "customer")
        .map((item) => item.transcription ?? item.content),
    );

    if (adaptiveMode !== "off") {
      await supabaseAdmin
        .from("conversations")
        .update({ communication_preferences: preferences })
        .eq("id", input.conversationId)
        .eq("organization_id", input.organizationId);
    }

    const { buildSystemPrompt } = await import("@/lib/ai/prompt.server");
    const availableCatalogProducts = (productsRes.data ?? []).filter(
      (product) => product.status === "active" && product.is_available,
    );
    const basePrompt = buildSystemPrompt({
      companyName: orgRes.data?.name ?? "a empresa",
      agent,
      business: businessRes.data,
      products: productsRes.data ?? [],
      knowledge: knowledgeRes.data ?? [],
    });
    const memoryPrompt = `\n\nMEMÓRIA PERSISTENTE DESTA CONVERSA\n${conversation.summary ?? "Ainda não há resumo; use as mensagens recentes."}\nUse este resumo como contexto, mas confirme qualquer informação comercial ausente em vez de inventar.\n\n${buildAdaptiveInstruction(adaptiveMode, preferences)}`;

    const { data: catalog } = await supabaseAdmin
      .from("product_media")
      .select("*")
      .eq("organization_id", input.organizationId)
      .order("sort_order")
      .order("id")
      .limit(100);
    const { selectCatalogMedia } = await import("@/lib/product-media");
    const selectedMedia = entitlements.capabilities.includes("midias_catalogo")
      ? selectCatalogMedia(
          input.organizationId,
          transcription ?? text,
          history
            .filter((item) => item.id !== incoming.id)
            .slice(-6)
            .map((item) => item.content)
            .join(" "),
          availableCatalogProducts,
          catalog ?? [],
        )
      : [];
    const mediaInstruction = selectedMedia.length
      ? `\nArquivos reais selecionados para anexar à resposta: ${selectedMedia.map((m) => m.description ?? m.kind).join(", ")}. Não diga que já foram entregues.`
      : "\nNenhuma mídia foi selecionada. Não prometa envio de fotos, vídeos ou documentos; se o cliente pediu, esclareça o produto ou informe que não há arquivo cadastrado disponível.";
    const { generateReply } = await import("@/lib/ai/provider.server");
    const result = await generateReply([
      { role: "system", content: `${basePrompt}${memoryPrompt}${mediaInstruction}` },
      ...history.map((item) => ({
        role: item.author === "customer" ? ("user" as const) : ("assistant" as const),
        content:
          item.message_type === "audio" && item.transcription
            ? `${item.content}\nTranscrição do áudio: ${item.transcription}`
            : item.content,
        ...(item.id === incoming.id &&
        input.media &&
        (input.media.kind === "image" || input.media.kind === "video")
          ? {
              attachments: [
                {
                  kind: input.media.kind,
                  dataUrl: input.media.dataUrl,
                  mimeType: parsedMedia!.mimeType,
                },
              ],
            }
          : {}),
      })),
    ]);

    const { data: outgoing, error: outgoingError } = await supabaseAdmin
      .from("conversation_messages")
      .insert({
        organization_id: input.organizationId,
        conversation_id: input.conversationId,
        agent_id: agent.id,
        lead_id: conversation.lead_id,
        author: "ai",
        direction: "outgoing",
        message_type: "text",
        processing_status: "processed",
        response_message_id: incoming.id,
        content: result.text,
        is_simulated: conversation.is_simulation,
        provider_status: "processed",
        status_updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (outgoingError || !outgoing)
      throw new Error("A resposta foi gerada, mas não conseguimos salvá-la.");

    const outgoingMessageIds = [outgoing.id];
    for (const media of selectedMedia) {
      const { data: attached, error } = await supabaseAdmin
        .from("conversation_messages")
        .insert({
          organization_id: input.organizationId,
          conversation_id: input.conversationId,
          agent_id: agent.id,
          lead_id: conversation.lead_id,
          author: "ai",
          direction: "outgoing",
          message_type: media.mime_type.startsWith("image/")
            ? "image"
            : media.kind === "video"
              ? "video"
              : "document",
          processing_status: "processed",
          response_message_id: incoming.id,
          content: media.description ?? "Arquivo do catálogo",
          media_path: media.storage_path,
          media_mime_type: media.mime_type,
          media_size_bytes: media.size_bytes,
          is_simulated: conversation.is_simulation,
          provider_status: conversation.is_simulation ? "processed" : "pending",
        })
        .select("id")
        .single();
      if (error || !attached) throw new Error("Não conseguimos registrar o arquivo selecionado.");
      outgoingMessageIds.push(attached.id);
    }
    await Promise.all([
      supabaseAdmin
        .from("conversation_messages")
        .update({
          processing_status: "processed",
          provider_status: "processed",
          status_updated_at: new Date().toISOString(),
        })
        .eq("id", incoming.id),
      supabaseAdmin
        .from("conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", input.conversationId),
      supabaseAdmin
        .from("usage_records")
        .insert({ organization_id: input.organizationId, metric: "ai_respostas", quantity: 1 }),
    ]);

    try {
      await refreshSummary(input.organizationId, input.conversationId);
    } catch (summaryError) {
      console.error("[seller] falha ao atualizar resumo", errorMessage(summaryError));
    }

    return {
      status: "ok",
      reply: result.text,
      incomingMessageId: incoming.id,
      outgoingMessageIds,
      ...(transcription ? { transcription } : {}),
    };
  } catch (error) {
    const message = errorMessage(error);
    await supabaseAdmin
      .from("conversation_messages")
      .update({
        processing_status: "failed",
        processing_error: message.slice(0, 500),
        provider_status: "failed",
        status_updated_at: new Date().toISOString(),
      })
      .eq("id", incoming.id);
    await supabaseAdmin.from("integration_logs").insert({
      organization_id: input.organizationId,
      integration: "ai",
      level: "error",
      message: message.slice(0, 500),
    });
    throw new Error(message);
  }
}


async function countAiUsageThisMonth(organizationId: string): Promise<number> {
  const now = new Date();
  const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const { count, error } = await supabaseAdmin
    .from("usage_records")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .in("metric", ["ai_respostas", "ai_resumos"])
    .eq("period_month", monthStart);
  if (error) throw new Error("Não conseguimos verificar o uso de IA do plano.");
  return count ?? 0;
}
