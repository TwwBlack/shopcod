import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { processWhatsAppWebhook } from "@/lib/whatsapp.server";

function secureEqual(left: string, right: string) {
  const received = Buffer.from(left);
  const expected = Buffer.from(right);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

type EvolutionWebhookPayload = {
  event?: string;
  instance?: string;
  data?: { state?: string; status?: string };
};

export const Route = createFileRoute("/api/public/webhooks/evolution")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["EVOLUTION_WEBHOOK_SECRET"];
        if (!secret) return new Response("webhook_not_configured", { status: 503 });

        const receivedSecret = request.headers.get("x-vendra-webhook-secret") ?? "";
        if (!secureEqual(receivedSecret, secret)) return new Response("Forbidden", { status: 401 });

        let payload: EvolutionWebhookPayload;
        try {
          payload = (await request.json()) as EvolutionWebhookPayload;
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }
        if (!payload.instance) return new Response("Missing instance", { status: 400 });

        const { data: connection } = await supabaseAdmin
          .from("whatsapp_connections")
          .select("id, organization_id, status")
          .eq("provider", "evolution_api")
          .eq("provider_instance_name", payload.instance)
          .maybeSingle();
        if (!connection) return new Response("Unknown instance", { status: 404 });

        if (payload.event === "connection.update") {
          const state = payload.data?.state ?? payload.data?.status;
          const status = state === "open" ? "connected" : state === "connecting" ? "connecting" : "error";
          await supabaseAdmin
            .from("whatsapp_connections")
            .update({ status, last_error: null, last_checked_at: new Date().toISOString() })
            .eq("id", connection.id)
            .eq("organization_id", connection.organization_id);
          // Only notify on a real state transition; one notice per 10-minute window at most.
          if (connection.status !== status && (status === "connected" || status === "error")) {
            const { notifyOrganization, notifyPlatformAdmins } = await import("@/lib/notify.server");
            const stamp = `${connection.id}:${status}:${Math.floor(Date.now() / 600000)}`;
            if (status === "error") {
              await notifyOrganization(connection.organization_id, {
                type: "whatsapp_disconnected",
                title: "WhatsApp desconectado",
                message: "A conexão do WhatsApp precisa ser verificada.",
                link: "/app/configuracoes",
                entityType: "whatsapp",
                entityId: stamp,
              });
            }
            await notifyPlatformAdmins({
              type: status === "connected" ? "admin_whatsapp_connected" : "admin_whatsapp_disconnected",
              title: status === "connected" ? "WhatsApp conectado" : "WhatsApp desconectado",
              message: "Uma organização alterou o status da conexão do WhatsApp.",
              link: "/admin/usuarios",
              entityType: "whatsapp",
              entityId: stamp,
            });
          }
        }

        if (payload.event === "messages.upsert") {
          await processWhatsAppWebhook(payload as never);
        }

        return new Response(JSON.stringify({ received: true }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
