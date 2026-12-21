import assert from "node:assert/strict";
import test from "node:test";

import { expiredNoticeEntityId } from "./periodic-notices.server";

test("notificação vencida usa a mesma chave para o mesmo período", () => {
  const first = expiredNoticeEntityId("org", "paid", "2026-12-21T00:00:00Z");
  const second = expiredNoticeEntityId("org", "paid", "2026-12-21T00:00:00.000Z");
  assert.equal(first, second);
});

test("novo período vencido gera uma chave nova", () => {
  const old = expiredNoticeEntityId("org", "paid", "2026-11-21T00:00:00Z");
  const renewed = expiredNoticeEntityId("org", "paid", "2026-12-21T00:00:00Z");
  assert.notEqual(old, renewed);
});
