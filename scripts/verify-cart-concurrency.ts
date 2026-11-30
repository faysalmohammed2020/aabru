import "../lib/prisma-script-env.mjs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { PrismaClient } from "../generated/prisma";
import { createPrismaAdapter } from "../lib/prisma-adapter.mjs";
import { writeStandardCartItem } from "../lib/cart-write";

async function main() {
const db = new PrismaClient({ adapter: createPrismaAdapter() });
let userId: string | undefined;
try {
  const variant = await db.productVariant.findFirst({ where: { active: true, product: { deleted: false } }, select: { id: true, productId: true } });
  assert.ok(variant, "A product variant is required for the cart test");
  const user = await db.user.create({ data: { email: `cart-audit-${randomUUID()}@example.invalid`, name: "Temporary cart audit", role: "user" } });
  userId = user.id;
  const input = { userId, productId: variant.productId, variantId: variant.id, quantity: 1, mode: "increment" as const, maxQuantity: 7 };
  // No stock or orders are changed: cart quantities are validated against a test-only ceiling.
  const results = await Promise.allSettled(Array.from({ length: 20 }, () => writeStandardCartItem(db, input)));
  assert.equal(results.filter(result => result.status === "fulfilled").length, 7);
  const rows = await db.cartItem.findMany({ where: { userId } });
  assert.equal(rows.length, 1); assert.equal(rows[0].quantity, 7);
  const setResults = await Promise.all(Array.from({ length: 10 }, () => writeStandardCartItem(db, { ...input, mode: "set", quantity: 3 })));
  assert.equal(setResults.length, 10);
  assert.equal((await db.cartItem.findMany({ where: { userId } }))[0].quantity, 3);
  console.log("PASS: 20 simultaneous adds -> exactly 7 successes, one row, quantity 7; 10 simultaneous set writes -> quantity 3. No stock/order changes.");
} finally {
  if (userId) { await db.cartItem.deleteMany({ where: { userId } }); await db.user.delete({ where: { id: userId } }); }
  await db.$disconnect();
}
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
