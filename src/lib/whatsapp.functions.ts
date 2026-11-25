import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const organizationSchema = z.object({ organizationId: z.string().uuid() });

function integrationStatus(state: string) {
  if (state === "open") return "connected";
  if (state === "connecting") return "connecting";
  if (state === "close") return "not_configured";
  return "error";
}

type SafeConnection = {
  id: string;
  label: string;
  phone_number: string | null;
  provider: string;
  status: string;
  last_error: string | null;
  last_checked_at: string | null;
  created_at: string;
  updated_at: string;
  provider_instance_name: string | null;
  provider_instance_id: string | null;
};

/** Never leaks provider_token or webhook_secret to the browser. */
function publicConnection(connection: Record<string, unknown> | null): SafeConnection | null {
  if (!connection) return null;
  const str = (value: unknown) => (typeof value === "string" ? value : null);
  return {
    id: String(connection["id"]),
    label: String(connection["label"] ?? ""),
    phone_number: str(connection["phone_number"]),
    provider: String(connection["provider"] ?? ""),
    status: String(connection["status"] ?? ""),
    last_error: str(connection["last_error"]),
    last_checked_at: str(connection["last_checked_at"]),
    created_at: String(connection["created_at"] ?? ""),
    updated_at: String(connection["updated_at"] ?? ""),
    provider_instance_name: str(connection["provider_instance_name"]),
    provider_instance_id: str(connection["provider_instance_id"]),
  };
}

export const getWhatsappStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => organizationSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: isMember } = await context.supabase.rpc("is_org_member", { _org: data.organizationId });
    if (!isMember) throw new Error("Você não tem acesso a esta empresa.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: connection } = await supabaseAdmin
      .from("whatsapp_connections")
      .select("*")
      .eq("organization_id", data.organizationId)
      .order("created_at")
      .limit(1)
      .maybeSingle();

    if (!connection) {
      return {
        connection: null,
        credentials: { configured: false, missing: ["EVOLUTION_API_URL", "EVOLUTION_API_KEY", "EVOLUTION_WEBHOOK_SECRET"] },
        provider: "evolution_api" as const,
        webhookPath: "/api/public/webhooks/evolution",
        qrCode: null,
      };
    }

    const configured = Boolean(
      process.env["EVOLUTION_API_URL"] &&
        process.env["EVOLUTION_API_KEY"] &&
        process.env["EVOLUTION_WEBHOOK_SECRET"],
    );
    let liveStatus = connection.status;
    if (configured && connection.provider_instance_name) {
      try {
        const { getEvolutionConnectionStatus } = await import("@/lib/whatsapp-evolution.server");
        const result = await getEvolutionConnectionStatus(connection.provider_instance_name);
        liveStatus = integrationStatus(result.status);
        await supabaseAdmin
          .from("whatsapp_connections")
          .update({ status: liveStatus as never, last_checked_at: new Date().toISOString() })
          .eq("id", connection.id)
          .eq("organization_id", data.organizationId);
      } catch {
        // Keep the last known status when the provider is temporarily unavailable.
      }
    }

    return {
      connection: publicConnection({ ...connection, status: liveStatus }),
      credentials: {
        configured,
        missing: configured ? [] : ["EVOLUTION_API_URL", "EVOLUTION_API_KEY", "EVOLUTION_WEBHOOK_SECRET"],
      },
      provider: "evolution_api" as const,
      webhookPath: "/api/public/webhooks/evolution",
      qrCode: null,
    };
  });

export const checkWhatsappConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => organizationSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: isMember } = await context.supabase.rpc("is_org_member", { _org: data.organizationId });
    if (!isMember) throw new Error("Você não tem acesso a esta empresa.");
    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(data.organizationId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: connection } = await supabaseAdmin
      .from("whatsapp_connections")
      .select("*")
      .eq("organization_id", data.organizationId)
      .limit(1)
      .maybeSingle();
    if (!connection) throw new Error("Conexão de WhatsApp não encontrada.");

    const instanceName = connection.provider_instance_name ?? `vendra-${data.organizationId}`;
    await supabaseAdmin
      .from("whatsapp_connections")
      .update({ provider: "evolution_api", provider_instance_name: instanceName, status: "connecting" })
      .eq("id", connection.id)
      .eq("organization_id", data.organizationId);

    try {
      const evolution = await import("@/lib/whatsapp-evolution.server");
      const result = !connection.provider_instance_name || connection.provider !== "evolution_api"
        ? await evolution.createEvolutionConnection(data.organizationId, instanceName)
        : await evolution.connectEvolutionInstance(instanceName);
      const status = integrationStatus(result.status) === "connected" ? "connected" : "connecting";

      await supabaseAdmin
        .from("whatsapp_connections")
        .update({
          provider: "evolution_api",
          provider_instance_name: instanceName,
          provider_instance_id:
            (result as { instanceId?: string | null }).instanceId ?? connection.provider_instance_id,
          provider_token:
            (result as { token?: string | null }).token ?? connection.provider_token,
          status,
          last_error: null,
          last_checked_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", connection.id)
        .eq("organization_id", data.organizationId);

      await supabaseAdmin.from("analytics_events").insert({
        name: status === "connected" ? "whatsapp_connected" : "whatsapp_connection_started",
        organization_id: data.organizationId,
        user_id: context.userId,
      });

      return {
        status: status as "connected" | "connecting",
        message: status === "connected" ? "WhatsApp conectado." : "Escaneie o QR Code para conectar seu WhatsApp.",
        qrCode: result.qrCode,
      };
    } catch (error) {
      const message = String((error as Error).message);
      await supabaseAdmin
        .from("whatsapp_connections")
        .update({ status: "error", last_error: message, last_checked_at: new Date().toISOString() })
        .eq("id", connection.id)
        .eq("organization_id", data.organizationId);
      await supabaseAdmin.from("integration_logs").insert({
        organization_id: data.organizationId,
        integration: "whatsapp",
        level: "error",
        message,
      });
      const { notifyOrganization, notifyPlatformAdmins } = await import("@/lib/notify.server");
      const hour = Math.floor(Date.now() / 3600000);
      await notifyOrganization(data.organizationId, {
        type: "whatsapp_error",
        title: "Erro no WhatsApp",
        message: "Não conseguimos iniciar a conexão do WhatsApp. Tente novamente.",
        link: "/app/configuracoes",
        entityType: "whatsapp",
        entityId: `${connection.id}:error:${hour}`,
      });
      await notifyPlatformAdmins({
        type: "integration_error",
        title: "Erro de integração",
        message: "Falha ao conectar o WhatsApp de uma organização.",
        link: "/admin/webhooks",
        entityType: "integration",
        entityId: `${connection.id}:error:${hour}`,
      });
      return { status: "error" as const, message: "Não conseguimos iniciar a conexão do WhatsApp.", qrCode: null };
    }
  });

export const disconnectWhatsapp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => organizationSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: isMember } = await context.supabase.rpc("is_org_member", { _org: data.organizationId });
    if (!isMember) throw new Error("Você não tem acesso a esta empresa.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: connection } = await supabaseAdmin
      .from("whatsapp_connections")
      .select("id, provider_instance_name")
      .eq("organization_id", data.organizationId)
      .limit(1)
      .maybeSingle();
    if (!connection?.provider_instance_name) throw new Error("Nenhuma conexão do WhatsApp foi iniciada.");

    try {
      const { logoutEvolutionInstance } = await import("@/lib/whatsapp-evolution.server");
      await logoutEvolutionInstance(connection.provider_instance_name);
      await supabaseAdmin
        .from("whatsapp_connections")
        .update({ status: "not_configured", phone_number: null, last_error: null })
        .eq("id", connection.id)
        .eq("organization_id", data.organizationId);
      return { ok: true, message: "WhatsApp desconectado." };
    } catch {
      return { ok: false, message: "Não conseguimos desconectar o WhatsApp agora." };
    }
  });
