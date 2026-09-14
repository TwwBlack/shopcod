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
        .select("status, created_at")
        .eq("organization_id", data.organizationId)
        .gte("created_at", since),
      supabase
        .from("conversations")
        .select("is_simulation, mode, created_at")
        .eq("organization_id", data.organizationId)
        .gte("created_at", since),
      supabase
        .from("conversation_messages")
        .select("author, created_at")
        .eq("organization_id", data.organizationId)
        .gte("created_at", since),
    ]);

    const leadRows = leads.data ?? [];
    const conversationRows = conversations.data ?? [];
    const clientes = leadRows.filter((lead) => lead.status === "cliente").length;
    const daily = new Map<string, { leads: number; conversations: number; messages: number }>();
    for (let offset = data.days - 1; offset >= 0; offset -= 1) {
      const date = new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
      daily.set(date, { leads: 0, conversations: 0, messages: 0 });
    }
    for (const lead of leadRows as Array<{ created_at?: string }>) {
      const date = lead.created_at?.slice(0, 10);
      if (date && daily.has(date)) daily.get(date)!.leads += 1;
    }
    for (const conversation of conversationRows as Array<{ created_at?: string; is_simulation?: boolean }>) {
      const date = conversation.created_at?.slice(0, 10);
      if (date && daily.has(date) && !conversation.is_simulation) daily.get(date)!.conversations += 1;
    }
    for (const message of (messages.data ?? []) as Array<{ created_at?: string }>) {
      const date = message.created_at?.slice(0, 10);
      if (date && daily.has(date)) daily.get(date)!.messages += 1;
    }

    // Advanced analytics is a paid capability: the server decides, not the browser.
    const { getEntitlements } = await import("@/lib/entitlements.server");
    const entitlements = await getEntitlements(data.organizationId);
    const advancedAllowed = entitlements.capabilities.includes("analytics_avancado");

    return {
      leadsAtendidos: leadRows.length,
      clientes,
      conversas: conversationRows.filter((item) => !item.is_simulation).length,
      simulacoes: conversationRows.filter((item) => item.is_simulation).length,
      series: Array.from(daily, ([date, values]) => ({ date, ...values })),
      planName: entitlements.planName,
      advanced: advancedAllowed
        ? {
            leadsQuentes: leadRows.filter((lead) => lead.status === "quente").length,
            automatizados: conversationRows.filter((item) => item.mode === "ai").length,
            respostasIA: (messages.data ?? []).filter((item) => item.author === "ai").length,
            taxaConversao: leadRows.length ? Math.round((clientes / leadRows.length) * 100) : 0,
          }
        : null,
    };
  });
