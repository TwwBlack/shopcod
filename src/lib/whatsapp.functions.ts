import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const requiredVars = [
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "WHATSAPP_VERIFY_TOKEN",
  "WHATSAPP_APP_SECRET",
];

export const getWhatsappStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ organizationId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: connection } = await context.supabase
      .from("whatsapp_connections")
      .select("*")
      .eq("organization_id", data.organizationId)
      .order("created_at")
      .limit(1)
      .maybeSingle();

    const missing = requiredVars.filter((name) => !process.env[name]);
    return {
      connection,
      credentials: { configured: missing.length === 0, missing },
      webhookPath: "/api/public/webhooks/whatsapp",
    };
  });

/**
 * Verifies the WhatsApp credentials against the real API. It never marks the
 * connection as connected without a successful response from Meta.
 */
export const checkWhatsappConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ organizationId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const token = process.env["WHATSAPP_ACCESS_TOKEN"];
    const phoneId = process.env["WHATSAPP_PHONE_NUMBER_ID"];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const update = async (status: string, error?: string, phone?: string) => {
      await supabaseAdmin
        .from("whatsapp_connections")
        .update({
          status: status as never,
          last_error: error ?? null,
          last_checked_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...(phone ? { phone_number: phone } : {}),
        })
        .eq("organization_id", data.organizationId);
    };

    if (!token || !phoneId) {
      await update("awaiting_credentials", "Credenciais do WhatsApp não configuradas.");
      return {
        status: "awaiting_credentials" as const,
        message: "Seu WhatsApp ainda não está conectado: faltam as credenciais da API oficial.",
      };
    }

    await update("connecting");
    await supabaseAdmin.from("analytics_events").insert({
      name: "whatsapp_connection_started",
      organization_id: data.organizationId,
      user_id: context.userId,
    });

    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${phoneId}?fields=display_phone_number,verified_name`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) throw new Error(`A API do WhatsApp respondeu ${response.status}`);
      const payload = (await response.json()) as { display_phone_number?: string };
      await update("connected", undefined, payload.display_phone_number);
      await supabaseAdmin.from("analytics_events").insert({
        name: "whatsapp_connected",
        organization_id: data.organizationId,
        user_id: context.userId,
      });
      return { status: "connected" as const, message: "WhatsApp conectado." };
    } catch (error) {
      const message = String((error as Error).message);
      await update("error", message);
      await supabaseAdmin.from("integration_logs").insert({
        organization_id: data.organizationId,
        integration: "whatsapp",
        level: "error",
        message,
      });
      return { status: "error" as const, message: "Não conseguimos validar a conexão com o WhatsApp." };
    }
  });
