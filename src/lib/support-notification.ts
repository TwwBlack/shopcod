/** Billing confirmations still lead to billing; only problem notices open support. */
export function supportNotificationLink(type: string): string | null {
  const categories: Record<string, string> = {
    trial_ended: "trial_ended",
    plan_expired: "plan_expired",
    payment_failed: "payment_failed",
    client_subscription_canceled: "subscription_canceled",
    whatsapp_disconnected: "whatsapp",
    whatsapp_error: "whatsapp",
    ai_error: "ai_stopped",
    products_error: "products",
  };
  const category = categories[type];
  return category ? `/app/suporte?categoria=${category}` : null;
}