import test from "node:test";
import assert from "node:assert/strict";
import { writeStandardCartItem } from "../lib/cart-write.ts";
import { isDatabaseInteger } from "../lib/cart-quantity.ts";

const input = { userId: "test", productId: 1, variantId: 2, quantity: 3, mode: "increment", maxQuantity: 5 };
test("cart integers reject fractions, non-finite values and PostgreSQL integer overflow", () => {
  for (const value of [NaN, Infinity, -1, 0, 1.1, 2147483648]) assert.equal(isDatabaseInteger(value), false);
  assert.equal(isDatabaseInteger(2147483647), true);
});
test("invalid cart writes never touch the database", async () => {
  const db = { $queryRaw: async () => assert.fail("invalid write reached database") };
  for (const patch of [{ quantity: NaN }, { quantity: 0 }, { quantity: 1.5 }, { quantity: 6 }, { variantId: -1 }]) {
    await assert.rejects(writeStandardCartItem(db, { ...input, ...patch }), /quantity/);
  }
});
test("concurrent stock rejection is an actionable error instead of a false success", async () => {
  await assert.rejects(writeStandardCartItem({ $queryRaw: async () => [] }, input), /available stock/);
});
test("database failure propagates and successful writes return the committed row", async () => {
  const row = { id: 7, quantity: 3 };
  assert.equal(await writeStandardCartItem({ $queryRaw: async () => [row] }, input), row);
  await assert.rejects(writeStandardCartItem({ $queryRaw: async () => { throw new Error("connection failed"); } }, input), /connection failed/);
});
