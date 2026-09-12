import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

/**
 * Cakto subscription webhook. Signature is always verified before any write,
 * and every event is logged. Subscription access is decided here, never in the browser.
 */
export const Route = createFileRoute("/api/public/webhooks/cakto")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["CAKTO_WEBHOOK_SECRET"];
        if (!secret) {
          return new Response(JSON.stringify({ error: "webhook_not_configured" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }

        const body = await request.text();
        const signature = request.headers.get("x-cakto-signature") ?? "";
        const expected = createHmac("sha256", secret).update(body).digest("hex");
        const received = Buffer.from(signature);
        const digest = Buffer.from(expected);
        if (received.length !== digest.length || !timingSafeEqual(received, digest)) {
          return new Response("Invalid signature", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let payload: {
          event?: string;
          reference?: string;
          subscription_id?: string;
          customer_id?: string;
          plan?: string;
          period_end?: string;
        };
        try {
          payload = JSON.parse(body);
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }

        const organizationId = payload.reference ?? null;
        const eventType = payload.event ?? "unknown";

        const statusByEvent: Record<string, string> = {
          "subscription.created": "active",
          "subscription.activated": "active",
          "subscription.renewed": "active",
          "payment.approved": "active",
          "payment.pending": "payment_pending",
          "payment.failed": "past_due",
          "subscription.canceled": "canceled",
          "subscription.expired": "expired",
          "subscription.suspended": "suspended",
        };
        const nextStatus = statusByEvent[eventType];

        try {
          if (organizationId && nextStatus) {
            await supabaseAdmin
              .from("subscriptions")
              .update({
                status: nextStatus as never,
                ...(payload.plan ? { plan_code: payload.plan } : {}),
                ...(payload.subscription_id ? { provider_subscription_id: payload.subscription_id } : {}),
                ...(payload.customer_id ? { provider_customer_id: payload.customer_id } : {}),
                ...(payload.period_end ? { current_period_end: payload.period_end } : {}),
                updated_at: new Date().toISOString(),
              })
              .eq("organization_id", organizationId);
          }

          await supabaseAdmin.from("billing_events").insert({
            organization_id: organizationId,
            provider: "cakto",
            event_type: eventType,
            external_id: payload.subscription_id ?? null,
            status: nextStatus ? "processed" : "ignored",
            payload: payload as never,
          });
        } catch (error) {
          await supabaseAdmin.from("billing_events").insert({
            organization_id: organizationId,
            provider: "cakto",
            event_type: eventType,
            status: "failed",
            error: String((error as Error).message),
            payload: payload as never,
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
