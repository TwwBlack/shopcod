import { supabaseAdmin } from "@/integrations/supabase/client.server";

type IncomingMessage = {
  id: string;
  from: string;
  text: string;
  profileName?: string;
  mediaKind?: "image" | "audio" | "video";
};

type WhatsAppWebhookPayload = {
  entry?: Array<{
    changes?: Array<{
      value?: {
        contacts?: Array<{ profile?: { name?: string }; wa_id?: string }>;
        messages?: Array<{ from?: string; id?: string; text?: { body?: string }; type?: string }>;
      };
    }>;
  }>;
};

type EvolutionWebhookPayload = import("./whatsapp-incoming").EvolutionIncomingPayload;

function normalizePhone(phone: string) {
  return phone.replace(/\D/g, "");
}

function getIncomingMessages(payload: WhatsAppWebhookPayload): IncomingMessage[] {
  return (payload.entry ?? []).flatMap((entry) =>
    (entry.changes ?? []).flatMap((change) => {
      const value = change.value;
      return (value?.messages ?? [])
        .filter(
          (message) => message.type === "text" && message.id && message.from && message.text?.body,
        )
        .map((message) => {
          const contact = value?.contacts?.find((item) => item.wa_id === message.from);
          return {
            id: message.id!,
            from: normalizePhone(message.from!),
            text: message.text!.body!,
            ...(contact?.profile?.name ? { profileName: contact.profile.name } : {}),
          };
        });
    }),
  );
}


export async function sendWhatsAppText(organizationId: string, to: string, text: string) {
  const { requireActiveAccess } = await import("@/lib/access.server");
  await requireActiveAccess(organizationId);
  const { data: connection } = await supabaseAdmin
    .from("whatsapp_connections")
    .select("provider, provider_instance_name")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (!connection?.provider_instance_name || connection.provider !== "evolution_api") {
    throw new Error("Nenhuma conexão Evolution está configurada para esta organização.");
  }
  const { sendEvolutionText } = await import("@/lib/whatsapp-evolution.server");
  await sendEvolutionText(connection.provider_instance_name, normalizePhone(to), text);
}

/**
 * Registra no painel o que a empresa escreveu direto no WhatsApp.
 * Ignora o eco das mensagens que o próprio sistema enviou.
 */
async function recordPhoneMessages(payload: EvolutionWebhookPayload) {
  const { evolutionOutgoing } = await import("./whatsapp-incoming");
  const messages = evolutionOutgoing(payload);
  if (!messages.length || !payload.instance) return 0;

  const { data: connection } = await supabaseAdmin
    .from("whatsapp_connections")
    .select("organization_id")
    .eq("provider", "evolution_api")
    .eq("provider_instance_name", payload.instance)
    .maybeSingle();
  if (!connection?.organization_id) return 0;
  const organizationId = connection.organization_id;

  let recorded = 0;
  for (const message of messages) {
    const { data: known } = await supabaseAdmin
      .from("conversation_messages")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("external_id", message.id)
      .maybeSingle();
    if (known) continue;

    // Só registra conversas com quem já é cliente: contatos pessoais não viram lead.
    const { data: lead } = await supabaseAdmin
      .from("leads")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("phone", message.from)
      .limit(1)
      .maybeSingle();
    if (!lead) continue;
    const { data: conversation } = await supabaseAdmin
      .from("conversations")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("lead_id", lead.id)
      .eq("channel", "whatsapp")
      .eq("is_simulation", false)
      .order("last_message_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!conversation) continue;

    const content =
      message.text ||
      (message.mediaKind === "audio"
        ? "Áudio enviado pelo WhatsApp."
        : message.mediaKind === "video"
          ? "Vídeo enviado pelo WhatsApp."
          : "Imagem enviada pelo WhatsApp.");

    // Eco de uma resposta da IA ou do painel: mesmo texto, há poucos minutos, ainda sem id.
    const { data: echo } = await supabaseAdmin
      .from("conversation_messages")
      .select("id")
      .eq("conversation_id", conversation.id)
      .eq("direction", "outgoing")
      .eq("content", content)
      .is("external_id", null)
      .gte("created_at", new Date(Date.now() - 3 * 60_000).toISOString())
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (echo) {
      await supabaseAdmin
        .from("conversation_messages")
        .update({ external_id: message.id })
        .eq("id", echo.id);
      continue;
    }

    const { error } = await supabaseAdmin.from("conversation_messages").insert({
      organization_id: organizationId,
      conversation_id: conversation.id,
      lead_id: lead.id,
      author: "human",
      direction: "outgoing",
      message_type: "text",
      content,
      is_simulated: false,
      external_id: message.id,
      provider_status: "sent",
      status_updated_at: new Date().toISOString(),
    });
    if (error) continue;
    // A pessoa assumiu a conversa: a IA para de responder até ser reativada no painel.
    await supabaseAdmin
      .from("conversations")
      .update({ mode: "human", last_message_at: new Date().toISOString() })
      .eq("id", conversation.id)
      .eq("organization_id", organizationId);
    recorded += 1;
  }
  return recorded;
}

export async function processWhatsAppWebhook(payload: WhatsAppWebhookPayload) {
  const evolutionPayload = payload as EvolutionWebhookPayload;
  if (evolutionPayload.data?.key?.fromMe) {
    return { processed: await recordPhoneMessages(evolutionPayload) };
  }
  const messages = evolutionPayload.instance
    ? (await import("./whatsapp-incoming")).evolutionIncoming(evolutionPayload)
    : getIncomingMessages(payload);
  if (!messages.length) return { processed: 0 };

  const instanceName = evolutionPayload.instance;
  if (!instanceName) throw new Error("O processamento pela API oficial do WhatsApp ainda não está configurado. Use a conexão Evolution.");
  const { data: connection } = await supabaseAdmin
    .from("whatsapp_connections")
    .select("organization_id, provider_instance_name")
    .eq("provider", "evolution_api")
    .eq("provider_instance_name", instanceName ?? "")
    .maybeSingle();
  if (!connection?.organization_id)
    throw new Error("A instância Evolution não está vinculada a uma organização.");

  const { resolveOrganizationAccess } = await import("@/lib/access.server");
  if (!(await resolveOrganizationAccess(connection.organization_id)).allowed) return { processed: 0 };

  let processed = 0;
  for (const message of messages) {
    const { data: lead } = await supabaseAdmin
      .from("leads")
      .select("id, name, phone")
      .eq("organization_id", connection.organization_id)
      .eq("phone", message.from)
      .limit(1)
      .maybeSingle();
    let currentLead =
      lead ??
      (
        await supabaseAdmin
          .from("leads")
          .insert({
            organization_id: connection.organization_id,
            name: message.profileName ?? message.from,
            phone: message.from,
            source: "whatsapp",
          })
          .select("id, name, phone")
          .single()
      ).data;
    if (!currentLead) currentLead = (await supabaseAdmin.from("leads").select("id,name,phone").eq("organization_id", connection.organization_id).eq("phone", message.from).maybeSingle()).data;
    if (!currentLead) throw new Error("Não conseguimos identificar o cliente.");
    if (!lead) {
      const { notifyOrganization } = await import("@/lib/notify.server");
      await notifyOrganization(connection.organization_id, {
        type: "new_lead",
        title: "Novo lead",
        message: `${currentLead.name} entrou em contato pelo WhatsApp.`,
        link: "/app/leads",
        entityType: "lead",
        entityId: currentLead.id,
      });
    }

    let { data: conversation } = await supabaseAdmin
      .from("conversations")
      .select("id, mode")
      .eq("organization_id", connection.organization_id)
      .eq("lead_id", currentLead.id)
      .eq("channel", "whatsapp")
      .eq("is_simulation", false)
      .order("last_message_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!conversation) {
      conversation = (
        await supabaseAdmin
          .from("conversations")
          .insert({
            organization_id: connection.organization_id,
            lead_id: currentLead.id,
            channel: "whatsapp",
            is_simulation: false,
            title: currentLead.name,
          })
          .select("id, mode")
          .single()
      ).data;
      if (conversation) {
        const { notifyOrganization } = await import("@/lib/notify.server");
        await notifyOrganization(connection.organization_id, {
          type: "new_conversation",
          title: "Nova conversa",
          message: `Nova conversa com ${currentLead.name}.`,
          link: "/app/conversas",
          entityType: "conversation",
          entityId: conversation.id,
        });
      }
    }
    if (!conversation) conversation = (await supabaseAdmin.from("conversations").select("id,mode").eq("organization_id", connection.organization_id).eq("lead_id", currentLead.id).eq("channel", "whatsapp").eq("is_simulation", false).maybeSingle()).data;
    if (!conversation) throw new Error("Não conseguimos abrir a conversa.");

    // Check before downloading/transcribing a repeated provider event.
    const { data: duplicate } = await supabaseAdmin.from("conversation_messages").select("id").eq("organization_id", connection.organization_id).eq("external_id", message.id).maybeSingle();
    if (duplicate) continue;
    let media: import("./seller.server").SellerMediaInput | undefined;
    if (message.mediaKind) {
      const { downloadEvolutionMedia } = await import("./whatsapp-evolution.server");
      media = { kind: message.mediaKind, dataUrl: await downloadEvolutionMedia(instanceName, message.id) };
    }
    const { processSellerMessage } = await import("@/lib/seller.server");
    const result = await processSellerMessage({
      organizationId: connection.organization_id,
      conversationId: conversation.id,
      message: message.text,
      externalId: message.id,
      ...(media ? { media } : {}),
    });
    if (result.status === "duplicate") continue;
    if (result.status === "ok" && result.reply) {
      for (const id of result.outgoingMessageIds ?? []) {
        const { data: outgoing } = await supabaseAdmin.from("conversation_messages").select("id,content,media_path,media_mime_type,provider_status").eq("id", id).eq("organization_id", connection.organization_id).single();
        if (!outgoing) continue;
        try {
          if (outgoing.media_path && outgoing.media_mime_type) {
            const { data: blob, error } = await supabaseAdmin.storage.from("shopcod-media").download(outgoing.media_path);
            if (error || !blob) throw new Error("Não conseguimos abrir o arquivo do catálogo.");
            const { blobToDataUrl } = await import("./multimodal.server");
            const { sendEvolutionMedia } = await import("./whatsapp-evolution.server");
            await sendEvolutionMedia(instanceName, message.from, { mimeType: outgoing.media_mime_type, dataUrl: blobToDataUrl(new Uint8Array(await blob.arrayBuffer()), outgoing.media_mime_type), fileName: outgoing.media_path.split("/").pop() ?? "arquivo", caption: outgoing.content });
          } else await sendWhatsAppText(connection.organization_id, message.from, outgoing.content);
          await supabaseAdmin.from("conversation_messages").update({ provider_status: "sent", status_updated_at: new Date().toISOString() }).eq("id", id);
        } catch (error) {
          await supabaseAdmin.from("conversation_messages").update({ provider_status: "failed", processing_error: error instanceof Error ? error.message : "Falha no envio", status_updated_at: new Date().toISOString() }).eq("id", id);
          await supabaseAdmin.from("integration_logs").insert({ organization_id: connection.organization_id, integration: "whatsapp", level: "error", message: "Falha ao enviar resposta ou arquivo. Verifique a conversa antes de reenviar.", context: { message_id: id } });
          throw error;
        }
      }
    }
    processed += 1;
  }

  return { processed };
}
