import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { eventsFor } from "@/lib/notification-events";

export const listMyNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [list, unread] = await Promise.all([
      context.supabase
        .from("user_notifications")
        .select("id, scope, type, title, message, link, metadata, read_at, created_at")
        .eq("recipient_user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(30),
      context.supabase
        .from("user_notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_user_id", context.userId)
        .is("read_at", null),
    ]);
    if (list.error) throw new Error("Não conseguimos carregar suas notificações.");
    return { items: list.data ?? [], unread: unread.count ?? 0 };
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ ids: z.array(z.string().uuid()).max(100).optional() }).parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("user_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_user_id", context.userId)
      .is("read_at", null);
    if (data.ids?.length) query = query.in("id", data.ids);
    const { error } = await query;
    if (error) throw new Error("Não conseguimos atualizar as notificações.");
    return { ok: true };
  });

export const deleteNotifications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ ids: z.array(z.string().uuid()).max(100).optional(), readOnly: z.boolean().optional() })
      .parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("user_notifications")
      .delete()
      .eq("recipient_user_id", context.userId);
    if (data.ids?.length) query = query.in("id", data.ids);
    else if (data.readOnly) query = query.not("read_at", "is", null);
    else throw new Error("Nada para remover.");
    const { error } = await query;
    if (error) throw new Error("Não conseguimos remover as notificações.");
    return { ok: true };
  });

const scopeSchema = z.object({ scope: z.enum(["admin", "client"]) });

async function assertScope(context: { supabase: unknown; userId: string }, scope: string) {
  if (scope !== "admin") return;
  const supabase = context.supabase as {
    rpc: (fn: string, args: Record<string, string>) => Promise<{ data: boolean | null }>;
  };
  const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Acesso restrito.");
}

export const getNotificationPreferences = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => scopeSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertScope(context, data.scope);
    const { data: rows } = await context.supabase
      .from("notification_preferences")
      .select("event_type, enabled")
      .eq("user_id", context.userId)
      .eq("channel", "in_app");
    const saved = new Map((rows ?? []).map((row) => [row.event_type, row.enabled]));
    return eventsFor(data.scope).map((event) => ({
      type: event.type,
      label: event.label,
      enabled: saved.get(event.type) ?? event.defaultEnabled,
    }));
  });

export const setNotificationPreference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    scopeSchema
      .extend({ eventType: z.string().min(2).max(60), enabled: z.boolean() })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertScope(context, data.scope);
    if (!eventsFor(data.scope).some((event) => event.type === data.eventType)) {
      throw new Error("Tipo de notificação inválido.");
    }
    const { error } = await context.supabase.from("notification_preferences").upsert(
      {
        user_id: context.userId,
        scope: data.scope,
        event_type: data.eventType,
        channel: "in_app",
        enabled: data.enabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,event_type,channel" },
    );
    if (error) throw new Error("Não conseguimos salvar sua preferência.");
    return { ok: true };
  });
