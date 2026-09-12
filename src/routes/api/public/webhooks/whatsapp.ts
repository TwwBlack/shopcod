import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

/**
 * WhatsApp Cloud API webhook. Until the credentials exist, it answers 503 —
 * it never pretends messages were received or delivered.
 */
export const Route = createFileRoute("/api/public/webhooks/whatsapp")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const verifyToken = process.env["WHATSAPP_VERIFY_TOKEN"];
        if (!verifyToken) return new Response("not_configured", { status: 503 });
        const url = new URL(request.url);
        if (
          url.searchParams.get("hub.mode") === "subscribe" &&
          url.searchParams.get("hub.verify_token") === verifyToken
        ) {
          return new Response(url.searchParams.get("hub.challenge") ?? "");
        }
        return new Response("Forbidden", { status: 403 });
      },
      POST: async ({ request }) => {
        const appSecret = process.env["WHATSAPP_APP_SECRET"];
        if (!appSecret) return new Response("not_configured", { status: 503 });

        const body = await request.text();
        const header = request.headers.get("x-hub-signature-256") ?? "";
        const expected = `sha256=${createHmac("sha256", appSecret).update(body).digest("hex")}`;
        const received = Buffer.from(header);
        const digest = Buffer.from(expected);
        if (received.length !== digest.length || !timingSafeEqual(received, digest)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let payload: unknown;
        try {
          payload = JSON.parse(body);
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }

        try {
          const { processWhatsAppWebhook } = await import("@/lib/whatsapp.server");
          const result = await processWhatsAppWebhook(
            payload as Parameters<typeof processWhatsAppWebhook>[0],
          );
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await supabaseAdmin.from("integration_logs").insert({
            integration: "whatsapp",
            level: "info",
            message: "Evento processado do WhatsApp",
            context: { size: body.length, processed: result.processed } as never,
          });
        } catch (error) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await supabaseAdmin.from("integration_logs").insert({
            integration: "whatsapp",
            level: "error",
            message: String((error as Error).message),
            context: { size: body.length } as never,
          });
          return new Response("Processing error", { status: 500 });
        }

        return new Response(JSON.stringify({ received: true }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
