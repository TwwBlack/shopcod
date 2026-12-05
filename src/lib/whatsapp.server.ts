import { supabaseAdmin } from "@/integrations/supabase/client.server";

type IncomingMessage = {
  id: string;
  from: string;
  text: string;
  profileName?: string;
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

type EvolutionWebhookPayload = {
  event?: string;
  instance?: string;
  data?: {
    key?: { id?: string; remoteJid?: string; fromMe?: boolean };
    pushName?: string;
    message?: {
      conversation?: string;
      extendedTextMessage?: { text?: string };
    };
    messageType?: string;
  };
};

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

function getEvolutionIncomingMessage(payload: EvolutionWebhookPayload): IncomingMessage[] {
  if (payload.event !== "messages.upsert" || !payload.data?.key?.id) return [];
  const key = payload.data.key;
  if (key.fromMe || !key.remoteJid || key.remoteJid.endsWith("@g.us")) return [];
  const text = payload.data.message?.conversation ?? payload.data.message?.extendedTextMessage?.text;
  if (!text) return [];
  return [{
    id: key.id!,
    from: normalizePhone(key.remoteJid.split("@")[0] ?? ""),
    text,
    ...(payload.data.pushName ? { profileName: payload.data.pushName } : {}),
  }];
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

async function generateConversationReply(organizationId: string, conversationId: string) {
  const [agentRes, businessRes, productsRes, knowledgeRes, orgRes, historyRes] = await Promise.all([
    supabaseAdmin
      .from("ai_agents")
      .select("*")
      .eq("organization_id", organizationId)
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from("business_profiles")
      .select("*")
      .eq("organization_id", organizationId)
      .maybeSingle(),
    supabaseAdmin
      .from("products")
      .select(
        "name, description, price_cents, promo_price_cents, payment_link, is_available, category, extra_info",
      )
      .eq("organization_id", organizationId)
      .eq("status", "active")
      .limit(50),
    supabaseAdmin
      .from("knowledge_entries")
      .select("title, content")
      .eq("organization_id", organizationId)
      .limit(50),
    supabaseAdmin.from("organizations").select("name").eq("id", organizationId).maybeSingle(),
    supabaseAdmin
      .from("conversation_messages")
      .select("author, content")
      .eq("conversation_id", conversationId)
      .order("created_at")
      .limit(30),
  ]);

  if (!agentRes.data) throw new Error("Nenhum vendedor de IA configurado.");

  const { buildSystemPrompt } = await import("@/lib/ai/prompt.server");
  const { generateReply } = await import("@/lib/ai/provider.server");
  const system = buildSystemPrompt({
    companyName: orgRes.data?.name ?? "a empresa",
    agent: agentRes.data,
    business: businessRes.data,
    products: productsRes.data ?? [],
    knowledge: knowledgeRes.data ?? [],
  });
  const result = await generateReply([
    { role: "system", content: system },
    ...(historyRes.data ?? []).map((item) => ({
      role: item.author === "customer" ? ("user" as const) : ("assistant" as const),
      content: item.content,
    })),
  ]);
  await supabaseAdmin.from("conversation_messages").insert({
    organization_id: organizationId,
    conversation_id: conversationId,
    author: "ai",
    content: result.text,
    is_simulated: false,
  });
  await supabaseAdmin
    .from("conversations")
    .update({ last_message_at: new Date().toISOString() })
    .eq("id", conversationId);
  return result.text;
}

export async function processWhatsAppWebhook(payload: WhatsAppWebhookPayload) {
  const evolutionPayload = payload as EvolutionWebhookPayload;
  const messages = evolutionPayload.instance
    ? getEvolutionIncomingMessage(evolutionPayload)
    : getIncomingMessages(payload);
  if (!messages.length) return { processed: 0 };

  const instanceName = evolutionPayload.instance;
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
    const currentLead =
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
    if (!currentLead) continue;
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
    if (!conversation) continue;

    await supabaseAdmin.from("conversation_messages").insert({
      organization_id: connection.organization_id,
      conversation_id: conversation.id,
      author: "customer",
      content: message.text,
      is_simulated: false,
    });
    await supabaseAdmin
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", conversation.id);

    if (conversation.mode === "ai") {
      if (!(await resolveOrganizationAccess(connection.organization_id)).allowed) continue;
      const reply = await generateConversationReply(connection.organization_id, conversation.id);
      await sendWhatsAppText(connection.organization_id, message.from, reply);
    }
    processed += 1;
  }

  return { processed };
}
