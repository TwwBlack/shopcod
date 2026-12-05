import type { Database } from "@/integrations/supabase/types";

export type SubscriptionStatus = Database["public"]["Enums"]["subscription_status"];
export type SubscriptionTiming = {
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  current_period_end: string | null;
};

/** Paid status and courtesy access remain separate; deadlines use an exclusive end. */
export function effectiveSubscriptionStatus(sub: SubscriptionTiming, now = Date.now()): SubscriptionStatus {
  const deadline = sub.status === "trial" ? sub.trial_ends_at : sub.current_period_end;
  if (sub.status === "active" && !deadline) return "expired";
  if (["trial", "active", "canceled", "past_due"].includes(sub.status) && deadline) {
    const end = Date.parse(deadline);
    if (!Number.isFinite(end) || end <= now) return "expired";
  }
  return sub.status;
}

/** Apply before pagination so stale rows appear in the correct administrative filter. */
export function subscriptionStatusFilter(status: string, now: string): string {
  const ended = ["active", "canceled", "past_due"].map(
    (value) => `and(status.eq.${value},current_period_end.lte.${now})`,
  );
  if (status === "expired") return [
    "status.eq.expired", `and(status.eq.trial,trial_ends_at.lte.${now})`,
    "and(status.eq.active,current_period_end.is.null)", ...ended,
  ].join(",");
  if (status === "trial") return `and(status.eq.trial,or(trial_ends_at.is.null,trial_ends_at.gt.${now}))`;
  if (status === "active") return `and(status.eq.active,current_period_end.gt.${now})`;
  if (status === "canceled" || status === "past_due") {
    return `and(status.eq.${status},or(current_period_end.is.null,current_period_end.gt.${now}))`;
  }
  return `status.eq.${status}`;
}

export const subscriptionStatusLabels: Record<SubscriptionStatus, string> = {
  trial: "Em teste", active: "Ativa", expired: "Expirada", canceled: "Cancelada",
  payment_pending: "Pagamento pendente", past_due: "Em atraso", suspended: "Suspensa",
};