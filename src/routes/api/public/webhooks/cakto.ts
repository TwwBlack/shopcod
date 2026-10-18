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

        const eventData = (Array.isArray(payload.data) ? payload.data[0] : payload.data) as
          | {
              id?: string;
              refId?: string;
              customer?: { id?: string; email?: string };
              subscription?: { id?: string; current_period_end?: string } | null;
              plan?: string;
              plan_code?: string;
              period_end?: string;
              current_period_end?: string;
              sck?: string | null;
              utm_content?: string | null;
              checkoutUrl?: string | null;
              offer?: { id?: string } | null;
            }
          | undefined;
        const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
        let resolvedBy: string | null = null;
        let organizationId: string | null = null;
        // 1) Código da empresa enviado no link de checkout (sck / utm_content).
        for (const candidate of [eventData?.sck, eventData?.utm_content, eventData?.refId]) {
          if (isUuid(candidate)) {
            const { data: org } = await supabaseAdmin.from("organizations").select("id").eq("id", candidate).maybeSingle();
            if (org) {
              organizationId = org.id;
              resolvedBy = "checkout_ref";
              break;
            }
          }
        }
        // 2) Assinatura já conhecida (renovações, cancelamentos, atrasos).
        const knownSubscriptionId = eventData?.subscription?.id;
        if (!organizationId && knownSubscriptionId) {
          const { data: sub } = await supabaseAdmin
            .from("subscriptions")
            .select("organization_id")
            .eq("provider", "cakto")
            .eq("provider_subscription_id", knownSubscriptionId)
            .maybeSingle();
          if (sub) {
            organizationId = sub.organization_id;
            resolvedBy = "subscription";
          }
        }
        // 3) Último recurso: e-mail do checkout, só se identificar uma única conta.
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
            if (memberships?.length === 1 && memberships[0]) {
              organizationId = memberships[0].organization_id;
              resolvedBy = "email";
            }
          }
        }

        // Plano e período a partir da oferta da Cakto (link cadastrado em cada plano).
        let offerPlanCode: string | null = null;
        let offerPeriod: "monthly" | "yearly" | null = null;
        const offerId = eventData?.offer?.id ?? null;
        if (offerId) {
          const { data: planRows } = await supabaseAdmin
            .from("plans")
            .select("code, cakto_checkout_url_monthly, cakto_checkout_url_yearly");
          const matches = (u: string | null) => {
            if (!u) return false;
            const slug = u.split("/").pop()?.split("?")[0] ?? "";
            return slug === offerId || slug.split("_")[0] === offerId;
          };
          for (const p of planRows ?? []) {
            if (matches(p.cakto_checkout_url_monthly)) { offerPlanCode = p.code; offerPeriod = "monthly"; break; }
            if (matches(p.cakto_checkout_url_yearly)) { offerPlanCode = p.code; offerPeriod = "yearly"; break; }
          }
        }
        // Nunca guardar o segredo do webhook no histórico.
        const { secret: _omitSecret, ...storedPayload } = payload;
        void _omitSecret;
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
            const planCode = offerPlanCode ?? eventData?.plan ?? eventData?.plan_code;
            const subscriptionId = eventData?.subscription?.id ?? eventData?.id;
            const customerId = eventData?.customer?.id;
            let periodEnd =
              eventData?.subscription?.current_period_end ??
              eventData?.period_end ??
              eventData?.current_period_end;
            if (!periodEnd && nextStatus === "active") {
              const days = offerPeriod === "yearly" ? 365 : 30;
              periodEnd = new Date(Date.now() + days * 86400000).toISOString();
            }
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
                ...(offerPeriod ? { billing_period: offerPeriod } : {}),
                ...(subscriptionId ? { provider_subscription_id: subscriptionId } : {}),
                ...(customerId ? { provider_customer_id: String(customerId) } : {}),
                ...(periodEnd ? { current_period_end: periodEnd } : {}),
                last_event_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              })
              .eq("organization_id", organizationId);
            if (error) throw error;

            // Only confirmed Cakto events reach this point (signature + secret verified).
            const adminEvents: Record<string, { type: string; title: string }> = {
              purchase_approved: { type: "new_subscription", title: "Nova assinatura" },
              subscription_created: { type: "new_subscription", title: "Nova assinatura" },
              subscription_renewed: { type: "payment_approved", title: "Pagamento aprovado" },
              purchase_refused: { type: "payment_refused", title: "Pagamento recusado" },
              subscription_renewal_refused: { type: "payment_refused", title: "Pagamento recusado" },
              subscription_late: { type: "payment_late", title: "Pagamento atrasado" },
              subscription_canceled: { type: "subscription_canceled", title: "Assinatura cancelada" },
              refund: { type: "refund", title: "Reembolso" },
              chargeback: { type: "chargeback", title: "Chargeback" },
            };
            const clientEvents: Record<string, { type: string; title: string; message: string }> = {
              purchase_refused: { type: "payment_failed", title: "Falha no pagamento", message: "Não conseguimos confirmar seu pagamento. Verifique em Assinatura." },
              subscription_renewal_refused: { type: "payment_failed", title: "Falha no pagamento", message: "A renovação da sua assinatura foi recusada." },
              subscription_late: { type: "payment_failed", title: "Falha no pagamento", message: "Seu pagamento está atrasado." },
              subscription_canceled: { type: "client_subscription_canceled", title: "Assinatura cancelada", message: "Sua assinatura foi cancelada." },
            };
            const { notifyOrganization, notifyPlatformAdmins } = await import("@/lib/notify.server");
            const entityId = `${externalId ?? organizationId}:${eventType}`;
            const adminEvent = adminEvents[eventType];
            if (adminEvent) {
              const { data: orgRow } = await supabaseAdmin.from("organizations").select("name").eq("id", organizationId).maybeSingle();
              const { data: planRow } = planCode
                ? await supabaseAdmin.from("plans").select("name, price_month_cents").eq("code", planCode).maybeSingle()
                : { data: null };
              const { formatBRL } = await import("@/lib/format");
              await notifyPlatformAdmins({
                type: adminEvent.type,
                title: adminEvent.title,
                message: `${orgRow?.name ?? "Organização"}${eventData?.customer?.email ? ` (${eventData.customer.email})` : ""}${planRow ? ` — plano ${planRow.name}, ${formatBRL(planRow.price_month_cents)}` : ""}. Status: ${nextStatus}.`,
                link: "/admin/assinaturas",
                entityType: "billing",
                entityId,
                metadata: { organization: orgRow?.name ?? null, plan: planCode ?? null, status: nextStatus, email: eventData?.customer?.email ?? null },
              });
            }
            const clientEvent = clientEvents[eventType];
            if (clientEvent) {
              await notifyOrganization(organizationId, {
                type: clientEvent.type,
                title: clientEvent.title,
                message: clientEvent.message,
                link: "/app/assinatura",
                entityType: "billing",
                entityId,
              });
            }
          }

          await supabaseAdmin.from("billing_events").insert({
            organization_id: organizationId,
            provider: "cakto",
            event_type: eventType,
            external_id: eventData?.id ?? null,
            status: nextStatus ? (organizationId ? "processed" : "unmatched") : "ignored",
            plan_code: offerPlanCode,
            billing_period: offerPeriod,
            customer_email: eventData?.customer?.email ?? null,
            error: nextStatus && !organizationId ? "Empresa não identificada no pagamento" : null,
            payload: { ...storedPayload, resolved_by: resolvedBy } as never,
          });
        } catch (error) {
          await supabaseAdmin.from("billing_events").insert({
            organization_id: organizationId,
            provider: "cakto",
            event_type: eventType,
            status: "failed",
            error: String((error as Error).message),
            payload: storedPayload as never,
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
