import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

function secureEqual(left: string, right: string) {
  const received = Buffer.from(left);
  const expected = Buffer.from(right);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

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
        const signatureHeader =
          process.env["CAKTO_WEBHOOK_SIGNATURE_HEADER"] ?? "x-cakto-signature";
        const signature = request.headers.get(signatureHeader) ?? "";
        const timestamp = request.headers.get("x-cakto-timestamp") ?? "";
        const timestampNumber = Number(timestamp);
        if (
          !Number.isInteger(timestampNumber) ||
          Math.abs(Date.now() / 1000 - timestampNumber) > SIGNATURE_TOLERANCE_SECONDS
        ) {
          return new Response("Invalid timestamp", { status: 401 });
        }
        const expected = createHmac("sha256", secret)
          .update(`${timestamp}.`)
          .update(body)
          .digest("hex");
        if (!secureEqual(signature, `v1=${expected}`)) {
          return new Response("Invalid signature", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let payload: {
          secret?: string;
          event?: string;
          data?: {
            id?: string;
            refId?: string;
            customer?: { id?: string; email?: string };
            subscription?: { id?: string; current_period_end?: string } | null;
            plan?: string;
            plan_code?: string;
            period_end?: string;
            current_period_end?: string;
          } | Array<{
            id?: string;
            refId?: string;
            customer?: { id?: string; email?: string };
            subscription?: { id?: string; current_period_end?: string } | null;
            plan?: string;
            plan_code?: string;
            period_end?: string;
            current_period_end?: string;
          }>;
        };
        try {
          payload = JSON.parse(body);
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }

        if (payload.secret !== secret) {
          return new Response("Invalid webhook secret", { status: 401 });
        }

        const eventData = Array.isArray(payload.data) ? payload.data[0] : payload.data;
        let organizationId =
          eventData?.refId && /^[0-9a-f-]{36}$/i.test(eventData.refId) ? eventData.refId : null;
        if (!organizationId && eventData?.customer?.email) {
          const { data: profiles } = await supabaseAdmin
            .from("profiles")
            .select("id")
            .eq("email", eventData.customer.email)
            .limit(2);
          if (profiles?.length === 1 && profiles[0]) {
            const { data: memberships } = await supabaseAdmin
              .from("organization_members")
              .select("organization_id")
              .eq("user_id", profiles[0].id)
              .limit(2);
            if (memberships?.length === 1 && memberships[0]) organizationId = memberships[0].organization_id;
          }
        }
        const eventType = payload.event ?? "unknown";

        const statusByEvent: Record<string, string> = {
          purchase_approved: "active",
          subscription_created: "active",
          subscription_renewed: "active",
          pix_gerado: "payment_pending",
          boleto_gerado: "payment_pending",
          purchase_refused: "past_due",
          subscription_renewal_refused: "past_due",
          subscription_late: "past_due",
          subscription_canceled: "canceled",
          refund: "canceled",
          chargeback: "suspended",
          subscription_paused: "suspended",
        };
        const nextStatus = statusByEvent[eventType];

        try {
          if (organizationId && nextStatus) {
            const planCode = eventData?.plan ?? eventData?.plan_code;
            const subscriptionId = eventData?.subscription?.id ?? eventData?.id;
            const customerId = eventData?.customer?.id;
            const periodEnd =
              eventData?.subscription?.current_period_end ??
              eventData?.period_end ??
              eventData?.current_period_end;
            const externalId = eventData?.id ?? subscriptionId;
            const { data: existingEvent } = await supabaseAdmin
              .from("billing_events")
              .select("id")
              .eq("provider", "cakto")
              .eq("external_id", externalId ?? "")
              .eq("event_type", eventType)
              .maybeSingle();
            if (existingEvent) {
              return new Response(JSON.stringify({ received: true, duplicate: true }), {
                headers: { "Content-Type": "application/json" },
              });
            }
            const { error } = await supabaseAdmin
              .from("subscriptions")
              .update({
                status: nextStatus as never,
                ...(planCode ? { plan_code: planCode } : {}),
                ...(subscriptionId ? { provider_subscription_id: subscriptionId } : {}),
                ...(customerId ? { provider_customer_id: customerId } : {}),
                ...(periodEnd ? { current_period_end: periodEnd } : {}),
                updated_at: new Date().toISOString(),
              })
              .eq("organization_id", organizationId);
            if (error) throw error;
          }

          await supabaseAdmin.from("billing_events").insert({
            organization_id: organizationId,
            provider: "cakto",
            event_type: eventType,
            external_id: eventData?.id ?? null,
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
