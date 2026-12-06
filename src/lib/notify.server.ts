import { defaultEnabled, type NotificationChannel } from "@/lib/notification-events";
import { supportNotificationLink } from "@/lib/support-notification";

/**
 * Server-only notification dispatcher. Every recipient is resolved here, on the
 * server: org events reach only members of that org, admin events reach only
 * users holding the admin role. Delivery is per channel so email/WhatsApp/push
 * can be added later as new senders without changing callers.
 */
type Payload = {
  type: string;
  title: string;
  message?: string | null;
  link?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function filterByPreference(userIds: string[], type: string, channel: NotificationChannel) {
  if (!userIds.length) return [];
  const db = await admin();
  const { data } = await db
    .from("notification_preferences")
    .select("user_id, enabled")
    .eq("event_type", type)
    .eq("channel", channel)
    .in("user_id", userIds);
  const explicit = new Map((data ?? []).map((row) => [row.user_id, row.enabled]));
  const fallback = defaultEnabled(type);
  return userIds.filter((id) => explicit.get(id) ?? fallback);
}

async function deliverInApp(
  recipients: string[],
  scope: "admin" | "client",
  organizationId: string | null,
  payload: Payload,
) {
  const allowed = await filterByPreference(recipients, payload.type, "in_app");
  if (!allowed.length) return;
  const db = await admin();
  const rows = allowed.map((recipient) => ({
    recipient_user_id: recipient,
    organization_id: organizationId,
    scope,
    type: payload.type,
    title: payload.title,
    message: payload.message ?? null,
    link: (scope === "client" ? supportNotificationLink(payload.type) : null) ?? payload.link ?? null,
    related_entity_type: payload.entityType ?? null,
    related_entity_id: payload.entityId ?? null,
    metadata: (payload.metadata ?? {}) as never,
  }));
  // Dedupe index (recipient, type, entity) makes repeated webhooks harmless.
  await db.from("user_notifications").upsert(rows, {
    onConflict: "recipient_user_id,type,related_entity_id",
    ignoreDuplicates: true,
  });
}

/** Notifies owners/admins of one organization. Never crosses tenants. */
export async function notifyOrganization(organizationId: string, payload: Payload) {
  try {
    const db = await admin();
    const { data } = await db
      .from("organization_members")
      .select("user_id")
      .eq("organization_id", organizationId)
      .in("role", ["owner", "admin"]);
    const ids = [...new Set((data ?? []).map((row) => row.user_id))];
    await deliverInApp(ids, "client", organizationId, payload);
  } catch (error) {
    console.error("notifyOrganization failed", error);
  }
}

/** Notifies platform administrators only. */
export async function notifyPlatformAdmins(payload: Payload) {
  try {
    const db = await admin();
    const { data } = await db.from("user_roles").select("user_id").eq("role", "admin");
    const ids = [...new Set((data ?? []).map((row) => row.user_id))];
    await deliverInApp(ids, "admin", null, payload);
  } catch (error) {
    console.error("notifyPlatformAdmins failed", error);
  }
}
