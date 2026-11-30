import test from "node:test";
import assert from "node:assert/strict";
import { cancelAiblCheckout } from "../lib/aibl-checkout-cancellation.ts";

function fixture({ paymentStatus = "UNPAID", status = "PENDING", active = 0 } = {}) {
  const events = [];
  const tx = {
    $queryRawUnsafe: async (_sql, orderId) => { assert.equal(orderId, 4); events.push("lock"); },
    order: { findUniqueOrThrow: async () => { events.push("read"); return { paymentStatus, status }; } },
    payment: { count: async ({ where }) => { assert.equal(where.orderId, 4); assert.deepEqual(where.status.in, ["INITIATED", "AUTHORIZED", "CAPTURED"]); events.push("attempts"); return active; } },
  };
  return { tx, events, cancel: async () => { events.push("cancel-with-inventory"); } };
}

test("checkout without a bank attempt cancels its order under the order lock", async () => {
  const { tx, events, cancel } = fixture();
  assert.equal(await cancelAiblCheckout(tx, 4, cancel), "cancelled");
  assert.deepEqual(events, ["lock", "read", "attempts", "cancel-with-inventory"]);
});

test("closing an active bank checkout preserves the attempt and its inventory", async () => {
  const { tx, events, cancel } = fixture({ active: 1 });
  assert.equal(await cancelAiblCheckout(tx, 4, cancel), "detached");
  assert.deepEqual(events, ["lock", "read", "attempts"]);
});

test("paid orders cannot be cancelled", async () => {
  const { tx, events, cancel } = fixture({ paymentStatus: "PAID" });
  assert.equal(await cancelAiblCheckout(tx, 4, cancel), "paid");
  assert.deepEqual(events, ["lock", "read"]);
});

test("repeated cancellation does not release inventory again", async () => {
  const { tx, events, cancel } = fixture({ status: "CANCELLED" });
  assert.equal(await cancelAiblCheckout(tx, 4, cancel), "closed");
  assert.deepEqual(events, ["lock", "read"]);
});
