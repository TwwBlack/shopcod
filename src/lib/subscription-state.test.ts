import { test } from "node:test";
import assert from "node:assert/strict";
import { effectiveSubscriptionStatus } from "./subscription-state";

const now = Date.parse("2026-12-05T18:07:00Z");
const past = "2026-12-05T18:06:59Z";
const future = "2026-12-05T18:07:01Z";

test("teste vencido fica expirado sem depender de novo acesso do cliente", () => {
  assert.equal(effectiveSubscriptionStatus({ status: "trial", trial_ends_at: past, current_period_end: null }, now), "expired");
});
test("assinatura ativa perde o acesso exatamente no fim do período pago", () => {
  assert.equal(effectiveSubscriptionStatus({ status: "active", trial_ends_at: null, current_period_end: "2026-12-05T18:07:00Z" }, now), "expired");
});
test("assinatura paga ainda dentro do prazo continua ativa", () => {
  assert.equal(effectiveSubscriptionStatus({ status: "active", trial_ends_at: past, current_period_end: future }, now), "active");
});
test("cancelamento preserva o período pago restante", () => {
  assert.equal(effectiveSubscriptionStatus({ status: "canceled", trial_ends_at: null, current_period_end: future }, now), "canceled");
});
test("cancelamento com período encerrado fica expirado", () => {
  assert.equal(effectiveSubscriptionStatus({ status: "canceled", trial_ends_at: null, current_period_end: past }, now), "expired");
});
test("assinatura ativa sem prazo confirmado não libera acesso indefinidamente", () => {
  assert.equal(effectiveSubscriptionStatus({ status: "active", trial_ends_at: null, current_period_end: null }, now), "expired");
});
test("pagamento pendente não vira confirmação fictícia de pagamento", () => {
  assert.equal(effectiveSubscriptionStatus({ status: "payment_pending", trial_ends_at: past, current_period_end: past }, now), "payment_pending");
});
test("assinatura suspensa não é reativada pelo prazo", () => {
  assert.equal(effectiveSubscriptionStatus({ status: "suspended", trial_ends_at: null, current_period_end: future }, now), "suspended");
});