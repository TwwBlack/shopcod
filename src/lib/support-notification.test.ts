import { test } from "node:test";
import assert from "node:assert/strict";
import { supportNotificationLink } from "./support-notification";

for (const [event, category] of Object.entries({ trial_ended: "trial_ended", plan_expired: "plan_expired", payment_failed: "payment_failed", client_subscription_canceled: "subscription_canceled", whatsapp_disconnected: "whatsapp", whatsapp_error: "whatsapp" })) {
  test(`aviso ${event} leva ao suporte na categoria ${category}`, () => {
    assert.equal(supportNotificationLink(event), `/app/suporte?categoria=${category}`);
  });
}
test("confirmação de pagamento não é tratada como problema de suporte", () => {
  assert.equal(supportNotificationLink("payment_approved"), null);
});