import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const schema = z.object({
  organizationId: z.string().uuid(),
  days: z.number().int().min(1).max(365).default(30),
});

/** Business outcome metrics, computed from the organization's own rows. */
export const getAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data, context }) => {
    const since = new Date(Date.now() - data.days * 86400000).toISOString();
    const { supabase } = context;

    const [leads, conversations, messages] = await Promise.all([
      supabase
        .from("leads")
        .select("status")
        .eq("organization_id", data.organizationId)
        .gte("created_at", since),
      supabase
        .from("conversations")
        .select("is_simulation, mode")
        .eq("organization_id", data.organizationId)
        .gte("created_at", since),
      supabase
        .from("conversation_messages")
        .select("author")
        .eq("organization_id", data.organizationId)
        .gte("created_at", since),
    ]);

    const leadRows = leads.data ?? [];
    const conversationRows = conversations.data ?? [];
    const clientes = leadRows.filter((lead) => lead.status === "cliente").length;

    return {
      leadsAtendidos: leadRows.length,
      leadsQuentes: leadRows.filter((lead) => lead.status === "quente").length,
      clientes,
      conversas: conversationRows.filter((item) => !item.is_simulation).length,
      simulacoes: conversationRows.filter((item) => item.is_simulation).length,
      automatizados: conversationRows.filter((item) => item.mode === "ai").length,
      respostasIA: (messages.data ?? []).filter((item) => item.author === "ai").length,
      taxaConversao: leadRows.length ? Math.round((clientes / leadRows.length) * 100) : 0,
    };
  });
