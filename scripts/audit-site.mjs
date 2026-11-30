// Read-only localhost smoke/security checks and a bounded load test.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const base = new URL(process.argv[2] || "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname), "Run load tests against localhost only");
const output = resolve(process.argv[3] || "artifacts/site-audit/runtime.json");
const report = { base: base.origin, mode: process.env.AUDIT_MODE || "development", timestamp: new Date().toISOString(), checks: [], load: [] };
async function request(path, init = {}) {
  const start = performance.now();
  const response = await fetch(new URL(path, base), { ...init, redirect: "manual", signal: AbortSignal.timeout(60000) });
  const body = await response.text();
  return { response, body, ms: Math.round(performance.now() - start), bytes: Buffer.byteLength(body) };
}
async function check(name, fn) {
  try { const detail = await fn(); report.checks.push({ name, passed: true, ...detail }); console.log("PASS", name); }
  catch (error) { report.checks.push({ name, passed: false, error: error.message }); console.log("FAIL", name, error.message); }
}
for (const path of ["/", "/ecommerce/products", "/ecommerce/checkout", "/ecommerce/cart", "/signin"]) {
  await check(`page ${path}`, async () => {
    const { response, body, ms, bytes } = await request(path);
    assert.equal(response.status, 200); assert.ok(body.includes("<html"));
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(response.headers.get("x-powered-by"), null);
    return { status: response.status, ms, bytes };
  });
}
for (const path of ["/api/products", "/api/products?paginated=true", "/api/cart", "/api/orders", "/api/customer-notifications", "/api/admin/order-notifications?limit=1", "/api/scm/notifications?limit=1"]) {
  await check(`unauthenticated ${path}`, async () => {
    const { response, body, ms } = await request(path);
    assert.ok([401, 403].includes(response.status), `Expected auth rejection; received ${response.status}`);
    assert.match(response.headers.get("cache-control") || "", /no-store/);
    assert.ok(!/"costPrice"|"passwordHash"/.test(body));
    return { status: response.status, ms };
  });
}
let productId;
const summaryPath = "/api/products?view=storefront&fields=summary";
await check("public search metadata and CDN caching", async () => {
  const { response, body, ms, bytes } = await request(summaryPath);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") || "", /s-maxage=60/);
  const products = JSON.parse(body); assert.ok(products.length > 0);
  productId = products[0].id;
  for (const product of products) assert.deepEqual(Object.keys(product).sort(), ["id", "image", "name"]);
  return { status: response.status, ms, bytes, products: products.length };
});
if (productId) {
  await check("private product detail requires permission", async () => {
    const { response } = await request(`/api/products/${productId}`); assert.equal(response.status, 401);
    return { status: response.status };
  });
  await check("public product detail omits internal costs and download IDs", async () => {
    const { response, body, ms, bytes } = await request(`/api/products/${productId}?view=storefront`);
    assert.equal(response.status, 200); assert.equal(JSON.parse(body).id, productId);
    assert.ok(!/"costPrice"|"digitalAssetId"|"passwordHash"/.test(body));
    assert.match(response.headers.get("cache-control") || "", /s-maxage=0/);
    return { status: response.status, ms, bytes };
  });
}
await check("invalid public product ID returns validation error", async () => {
  const { response } = await request("/api/products/invalid?view=storefront"); assert.equal(response.status, 400);
  return { status: response.status };
});
await check("cross-origin cancellation rejected", async () => {
  const { response } = await request("/api/aibl-wallet/pending", { method: "DELETE", headers: { Origin: "https://untrusted.example", "Content-Type": "application/json" }, body: "{}" });
  assert.equal(response.status, 403); return { status: response.status };
});
await check("protected payment screenshot is not public", async () => {
  const { response } = await request("/api/upload/paymentScreenshot/audit-nonexistent.png");
  assert.ok([401, 403, 404].includes(response.status)); return { status: response.status };
});
await check("environment files are not served", async () => {
  const { response, body } = await request("/.env"); assert.equal(response.status, 404);
  assert.ok(!body.includes("DATABASE_URL=")); return { status: response.status };
});

for (const path of [summaryPath, "/api/categories?view=storefront", "/api/store-features", "/"]) {
  await request(path); // Compile/warm before measuring.
  const samples = []; let next = 0; let errors = 0; const count = path === "/" ? 20 : 40;
  const concurrency = path === "/" ? 3 : 5;
  const start = performance.now();
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next++ < count) {
      try { const value = await request(path); samples.push(value.ms); if (value.response.status !== 200) errors++; }
      catch { errors++; }
    }
  }));
  samples.sort((a, b) => a - b); const elapsedMs = Math.round(performance.now() - start);
  const metric = { path, count, concurrency, errors, medianMs: samples[Math.ceil(samples.length * .5) - 1], p95Ms: samples[Math.ceil(samples.length * .95) - 1], elapsedMs, requestsPerSecond: +(count / (elapsedMs / 1000)).toFixed(2) };
  report.load.push(metric); console.log("LOAD", JSON.stringify(metric));
}
await mkdir(resolve(output, ".."), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2));
console.log("Report:", output);
if (report.checks.some(check => !check.passed) || report.load.some(run => run.errors)) process.exitCode = 1;
