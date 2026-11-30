import "../lib/prisma-script-env.mjs";
import { createPrismaAdapter } from "../lib/prisma-adapter.mjs";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
const require = createRequire(import.meta.url);
const { PrismaClient } = require("../generated/prisma");
const db = new PrismaClient({ adapter: createPrismaAdapter() });
const base = new URL(process.argv[2] || "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
let user;
try {
  const password = randomUUID();
  user = await db.user.create({ data: { email: `security-audit-${randomUUID()}@example.invalid`, name: "Temporary security audit", role: "user", passwordHash: await bcrypt.hash(password, 10) } });
  const jar = new Map();
  async function request(path, options = {}) {
    const response = await fetch(new URL(path, base), { ...options, redirect: "manual", signal: AbortSignal.timeout(45000),
      headers: { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), Origin: base.origin, ...options.headers } });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0]; const index = pair.indexOf("="); jar.set(pair.slice(0, index), pair.slice(index + 1));
    }
    return response;
  }
  const { csrfToken } = await (await request("/api/auth/csrf")).json();
  const login = await request("/api/auth/callback/credentials", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ email: user.email, password, csrfToken, json: "true", callbackUrl: base.origin + "/ecommerce/user" }) });
  assert.equal(login.status, 200);
  assert.equal((await (await request("/api/auth/session")).json()).user.id, user.id);
  console.log("PASS: real credentials login and customer session");
  const products = await (await request("/api/products?view=storefront&fields=summary")).json();
  for (const path of ["/api/products", `/api/products/${products[0].id}`, "/api/admin/order-notifications?limit=1"]) {
    const response = await request(path); assert.equal(response.status, 403, path);
    console.log("PASS: ordinary customer forbidden", path);
  }
  for (const quantity of [1.5, "NaN", 2147483648]) {
    const response = await request("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: products[0].id, quantity }) });
    assert.equal(response.status, 400); console.log("PASS: invalid cart quantity rejected", quantity);
  }
  const product = await (await request(`/api/products/${products[0].id}?view=storefront`)).json();
  const variant = product.variants.find(v => v.active && v.stock > 0);
  assert.ok(variant, "An in-stock variant is required for the HTTP cart test");
  const add = await request("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: product.id, variantId: variant.id, quantity: 1 }) });
  assert.equal(add.status, 201);
  const cartResponse = await request("/api/cart"); const cartText = await cartResponse.text();
  assert.equal(cartResponse.status, 200); assert.equal(JSON.parse(cartText).items.length, 1);
  assert.ok(!/"costPrice"|"digitalAssetId"|"passwordHash"/.test(cartText));
  assert.match(cartResponse.headers.get("cache-control") || "", /no-store/);
  console.log("PASS: customer add/read cart works, omits internal fields, and is never publicly cached");
} finally {
  if (user) {
    await db.cartItem.deleteMany({ where: { userId: user.id } });
    await db.activityLog.deleteMany({ where: { userId: user.id } });
    await db.user.delete({ where: { id: user.id } });
    console.log("Temporary test user, cart and activity removed");
  }
  await db.$disconnect();
}
