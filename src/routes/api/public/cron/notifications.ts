import { createFileRoute } from "@tanstack/react-router";

import { authenticateVendraCron } from "@/integrations/supabase/cron-auth-vendra";

/** Optional daily job: runs periodic notices for every organization. */
export const Route = createFileRoute("/api/public/cron/notifications")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateVendraCron(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { runPeriodicNotices } = await import("@/lib/periodic-notices.server");
        const { data } = await supabaseAdmin.from("subscriptions").select("organization_id");
        for (const row of data ?? []) await runPeriodicNotices(row.organization_id);
        return Response.json({ ok: true, organizations: data?.length ?? 0 });
      },
    },
  },
});
