import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Product funnel events. Kept in one place so the team can follow drop-off. */
export const analyticsEvents = [
  "landing_page_view",
  "signup_started",
  "signup_completed",
  "login_completed",
  "onboarding_started",
  "business_created",
  "product_created",
  "ai_agent_created",
  "whatsapp_connection_started",
  "whatsapp_connected",
  "first_test_message",
  "first_real_conversation",
  "trial_started",
  "checkout_started",
  "subscription_created",
  "subscription_canceled",
  "plan_upgraded",
  "plan_downgraded",
] as const;

const schema = z.object({
  name: z.string().min(2).max(60),
  organizationId: z.string().uuid().optional(),
  props: z.record(z.string(), z.unknown()).optional(),
});

export const trackEvent = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("analytics_events").insert({
        name: data.name,
        organization_id: data.organizationId ?? null,
        props: (data.props ?? {}) as never,
      });
    } catch (error) {
      console.error("[analytics] falha ao registrar evento", error);
    }
    return { ok: true };
  });
