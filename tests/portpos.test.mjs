import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as crypto from "node:crypto";
import { createRequire } from "node:module";
import * as core from "../lib/portpos-core.ts";
import * as settings from "../lib/portpos-settings.ts";
import * as secrets from "../lib/portpos-secrets.ts";
import { assertPortposReservations } from "../lib/portpos-inventory.ts";
import { isSameOriginRequest } from "../lib/request-origin.ts";

const { Prisma } = createRequire(import.meta.url)("../generated/prisma");
const previousSecret = process.env.PAYMENT_GATEWAY_ENCRYPTION_KEY;
process.env.PAYMENT_GATEWAY_ENCRYPTION_KEY = "portpos-test-encryption-secret-32-characters";
after(() => { if (previousSecret === undefined) delete process.env.PAYMENT_GATEWAY_ENCRYPTION_KEY; else process.env.PAYMENT_GATEWAY_ENCRYPTION_KEY = previousSecret; });
const invoiceId = "85BE2D4A320E9009";
const reference = "PP4_1234567890abcdef";
const expected = { reference, amount: "100.00", currency: "BDT" };
function invoice(overrides = {}) {
  return { result: "success", data: { invoice_id: invoiceId, reference, order: { amount: "100.00", currency: "BDT", status: "ACCEPTED", ...overrides } } };
}

test("PortPos auth follows the documented base64 APPKEY:md5(SECRETKEY+unix seconds) contract", () => {
  const expected = `Bearer ${Buffer.from("test-app:" + crypto.createHash("md5").update("test-secret1730000000").digest("hex")).toString("base64")}`;
  assert.equal(core.portposAuthorization("test-app", "test-secret", 1730000000), expected);
});
test("PortPos decimal normalization enforces provider limits without float comparison", () => {
  assert.equal(core.portposMoney("100"), "100.00"); assert.equal(core.portposMoney("0001.2"), "1.20");
  assert.equal(core.portposMoney("0.10"), "0.10"); assert.equal(core.portposMoney("99999999"), "99999999.00");
  for (const value of [null, NaN, Infinity, -1, "1e2", "1.001", "0.09", "99999999.01", "100000000", " 1", {}, "1/../../"]) assert.equal(core.portposMoney(value), null);
});
test("invoice validation rejects substituted references, amounts, currencies and IDs", () => {
  assert.equal(core.validatePortposInvoice(invoice(), expected).accepted, true);
  for (const patch of [{ amount: "99.99" }, { currency: "USD" }]) assert.throws(() => core.validatePortposInvoice(invoice(patch), expected), /did not match/);
  const foreign = invoice(); foreign.data.reference = "another-order";
  assert.throws(() => core.validatePortposInvoice(foreign, expected));
  assert.throws(() => core.validatePortposInvoice(invoice(), { ...expected, invoiceId: "ANOTHER123" }));
  assert.throws(() => core.validatePortposInvoice({ result: "failed", data: {} }, expected));
});
test("only exact authenticated ACCEPTED status proves success; unknown/failure values stay unconfirmed", () => {
  for (const status of ["PENDING", "FAILED", "CANCELLED", "success", "accepted", "UNKNOWN"]) assert.equal(core.validatePortposInvoice(invoice({ status }), expected).accepted, false);
});
test("hosted checkout URLs use only the documented sandbox/live hosts", () => {
  assert.equal(core.portposHostedUrl(invoiceId, true), `https://ppv2.portpos.com/v2/invoice/${invoiceId}`);
  assert.equal(core.portposHostedUrl(invoiceId, false), `https://payment.portpos.com/v2/invoice/${invoiceId}`);
  for (const value of ["https://evil.example", "../escape", "x?return=evil", "<script>"]) assert.throws(() => core.portposHostedUrl(value, true));
});
test("merchant settings encrypt both keys and never echo secrets or ciphertext to the browser", () => {
  const saved = secrets.normalizePortposSettings({ appKey: "test-app", secretKey: "test-secret", sandbox: true, isActive: true });
  assert.ok(!JSON.stringify(saved).includes("test-app")); assert.ok(!JSON.stringify(saved).includes("test-secret"));
  assert.deepEqual(secrets.decryptPortposCredentials(saved.credentialsEncrypted), { appKey: "test-app", secretKey: "test-secret" });
  assert.deepEqual(settings.publicPortposSettings(saved), { type: "PORTPOS", sandbox: true, isActive: true, hasCredentials: true });
  assert.equal(secrets.normalizePortposSettings({ sandbox: true, isActive: false }, saved).credentialsEncrypted, saved.credentialsEncrypted);
  assert.throws(() => secrets.normalizePortposSettings({ credentialsEncrypted: saved.credentialsEncrypted }));
  assert.throws(() => secrets.normalizePortposSettings({ appKey: "only-one-key" }));
});
test("encrypted merchant keys reject tampering and rotation changes account identity", () => {
  const one = secrets.normalizePortposSettings({ appKey: "a", secretKey: "b", sandbox: true });
  assert.throws(() => secrets.decryptPortposCredentials(one.credentialsEncrypted.slice(0, -8) + "XXXXXXXX"));
  const two = secrets.normalizePortposSettings({ appKey: "a", secretKey: "c", sandbox: true });
  assert.notEqual(secrets.portposConfiguration(one).accountFingerprint, secrets.portposConfiguration(two).accountFingerprint);
  assert.notEqual(secrets.portposConfiguration(one).accountFingerprint, secrets.portposConfiguration({ ...one, sandbox: false }).accountFingerprint);
});
test("billing payload includes required real customer details and postcode without inventing an email", () => {
  const order = { id: 4, name: "Test Customer", email: "test@example.invalid", phone_number: "01700000000", country: "Bangladesh", district: "Dhaka", area: "Dhanmondi", address_details: "Test street 1" };
  const payload = core.buildPortposInvoiceBody(order, "1209", { ...expected, redirectUrl: "https://shop.example/return", ipnUrl: "https://shop.example/ipn" });
  assert.equal(payload.billing.customer.address.country, "BD"); assert.equal(payload.billing.customer.address.zipcode, "1209");
  assert.equal(payload.order.amount, "100.00"); assert.equal(payload.order.validity, 900);
  assert.throws(() => core.validatePortposBilling({ ...order, email: null }, "1209"));
  assert.throws(() => core.validatePortposBilling(order, "12"));
});
test("mutation origin checks reject foreign and missing origins", () => {
  assert.equal(isSameOriginRequest(new Request("http://localhost:3000/api/portpos/init", { headers: { Origin: "http://localhost:3000" } })), true);
  assert.equal(isSameOriginRequest(new Request("http://localhost:3000/api/portpos/init", { headers: { Origin: "https://evil.example" } })), false);
  assert.equal(isSameOriginRequest(new Request("http://localhost:3000/api/portpos/init")), false);
});
test("inventory validation rejects missing, wrong-variant and excess reservations", async () => {
  const order = { id: 4, orderItems: [{ productId: 1, variantId: 2, quantity: 1, product: { type: "PHYSICAL", bundleFulfillmentMode: null }, bundleComponents: [] }] };
  const db = holds => ({ inventoryReservation: { findMany: async () => holds }, bundleStockReservation: { findMany: async () => [] } });
  const hold = { id: 1, stockLevelId: 3, quantity: 1, stockLevel: { productVariantId: 2 } };
  assert.deepEqual(await assertPortposReservations(db([hold]), order), { variants: [[1, 3, 1]], bundles: [] });
  for (const holds of [[], [{ ...hold, quantity: 2 }], [{ ...hold, stockLevel: { productVariantId: 99 } }]]) await assert.rejects(assertPortposReservations(db(holds), order), /reservations changed/);
});

const source = fs.readFileSync(new URL("../lib/portpos.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
function fixture({ remoteStatus = "ACCEPTED", remoteAmount = "100.00", remoteCurrency = "BDT", networkFailure = false, missingInventory = false, rejectedInitialization = false } = {}) {
  const events = []; const requests = [];
  const saved = secrets.normalizePortposSettings({ appKey: "test-app", secretKey: "test-secret", sandbox: true, isActive: true });
  const gateway = { id: 6, orderId: null, paymentGatewayData: saved };
  const order = { id: 4, userId: "customer", payment_method: "PORTPOS:6", paymentStatus: "UNPAID", status: "PENDING", currency: "BDT", grand_total: new Prisma.Decimal(100),
    name: "Test Customer", email: "test@example.invalid", phone_number: "01700000000", country: "Bangladesh", district: "Dhaka", area: "Dhaka", address_details: "Temporary street", commercialContext: { portposPostcode: "1209" }, orderItems: [] };
  let payment = null;
  const snapshot = { variants: [], bundles: [] };
  const db = {
    $queryRaw: async () => { events.push("lock"); },
    order: { findUnique: async () => ({ ...order }), findUniqueOrThrow: async () => ({ ...order }), update: async ({ data }) => { Object.assign(order, data); return order; } },
    payment: {
      findFirst: async ({ where }) => where.id === 6 ? gateway : where.id?.not ? null : payment && where.status?.in && !where.status.in.includes(payment.status) ? null : payment,
      findUnique: async () => payment ? { ...payment } : null,
      findUniqueOrThrow: async () => { assert.ok(payment); return { ...payment }; },
      create: async ({ data }) => { payment = { id: 10, createdAt: new Date(), ...data, amount: new Prisma.Decimal(data.amount) }; events.push("durable-attempt"); return { ...payment }; },
      update: async ({ data }) => { Object.assign(payment, data); return { ...payment }; },
      updateMany: async ({ data }) => { Object.assign(payment, data); return { count: 1 }; },
    },
  };
  let queue = Promise.resolve();
  db.$transaction = fn => { const work = queue.then(() => fn(db)); queue = work.catch(() => {}); return work; };
  const dependencies = {
    "server-only": {}, "node:crypto": crypto, "@/generated/prisma": { Prisma }, "@/lib/prisma": { prisma: db },
    "./portpos-settings": settings, "./portpos-secrets": secrets, "./portpos-core": core,
    "./payment-public-origin": { resolvePaymentPublicOrigin: () => "https://test-shop.example" },
    "./portpos-inventory": { assertPortposReservations: async () => { if (missingInventory) throw new core.PortposError("Inventory changed", 409); return snapshot; } },
    "./inventory": { commitOrderInventoryReservations: async () => events.push("commit-inventory") },
    "./order-inventory-lifecycle": { transitionOrderStatusWithInventory: async ({ nextStatus }) => { order.status = nextStatus; } },
    "./business-network/commission": { syncCommissionEntriesForOrderStatus: async () => events.push("commission") },
    "./order-notifications": { createOrderNotification: async () => events.push("notification") },
    "./payment-control/telemetry": { recordPaymentEvent: async () => {}, paymentFetch: async (_context, operation, url, init) => {
      requests.push({ operation, url, init });
      assert.ok(payment, "network must follow the durable attempt");
      if (networkFailure) throw new Error("simulated network timeout");
      const body = init.body ? JSON.parse(init.body) : null;
      if (body && rejectedInitialization) return Response.json({ result: "failed" }, { status: 400 });
      const ref = body?.order.reference || payment.externalId;
      return Response.json({ result: "success", data: { invoice_id: invoiceId, reference: ref,
        order: { amount: body ? "100.00" : remoteAmount, currency: body ? "BDT" : remoteCurrency, status: body ? "PENDING" : remoteStatus } } });
    } },
  };
  const sandbox = { exports: {}, Buffer, Date, JSON, URL, console, process: { env: { ...process.env, NEXTAUTH_SECRET: "test-callback-signing-secret-at-least-32" } }, require: name => { if (!(name in dependencies)) throw new Error("Unknown dependency " + name); return dependencies[name]; } };
  vm.runInNewContext(compiled, sandbox);
  return { service: sandbox.exports, events, requests, order, gateway, payment: () => payment };
}
test("invoice creation durably claims an attempt before HTTP and resume reuses the same invoice", async () => {
  const f = fixture(); const first = await f.service.initializePortposOrder(4, 6);
  assert.equal(first.redirectUrl, core.portposHostedUrl(invoiceId, true)); assert.ok(f.events.includes("durable-attempt"));
  const second = await f.service.initializePortposOrder(4, 6); assert.equal(second.reused, true);
  assert.equal(f.requests.length, 1); assert.equal(f.payment().paymentGatewayData.invoiceId, invoiceId);
});
test("browser return signatures bind the attempt and callback URLs respect provider length limits", () => {
  const f = fixture(); const urls = f.service.portposCallbackUrls(reference); const url = new URL(urls.redirectUrl);
  assert.ok(urls.redirectUrl.length <= 200); assert.ok(urls.ipnUrl.length <= 200);
  assert.equal(f.service.verifyPortposReturn(reference, url.searchParams.get("s")), true);
  assert.equal(f.service.verifyPortposReturn("PP5_1234567890abcdef", url.searchParams.get("s")), false);
  assert.equal(f.service.verifyPortposReturn(reference, "invalid"), false);
});
test("concurrent initialization does not issue two remote invoices", async () => {
  const f = fixture(); const values = await Promise.allSettled([f.service.initializePortposOrder(4), f.service.initializePortposOrder(4)]);
  assert.ok(values.some(r => r.status === "fulfilled")); assert.equal(f.requests.filter(r => r.operation === "INITIALIZE").length, 1);
});
test("timeouts retain the uncertain attempt and prevent a second invoice", async () => {
  const f = fixture({ networkFailure: true });
  await assert.rejects(f.service.initializePortposOrder(4)); assert.equal(f.payment().status, "INITIATED");
  await assert.rejects(f.service.initializePortposOrder(4), /attempt already exists/); assert.equal(f.requests.length, 1);
});
test("an explicit 4xx initialization rejection fails the attempt without releasing stock", async () => {
  const f = fixture({ rejectedInitialization: true });
  await assert.rejects(f.service.initializePortposOrder(4), /rejected initialization/);
  assert.equal(f.payment().status, "FAILED"); assert.equal(f.order.paymentStatus, "UNPAID");
  assert.ok(!f.events.includes("commit-inventory"));
});
test("verified ACCEPTED invoice commits inventory exactly once across duplicate callbacks", async () => {
  const f = fixture(); await f.service.initializePortposOrder(4);
  assert.equal((await f.service.reconcilePortposPayment(f.payment().externalId)).status, "success");
  assert.equal((await f.service.reconcilePortposPayment(f.payment().externalId)).status, "success");
  assert.equal(f.order.paymentStatus, "PAID"); assert.equal(f.order.status, "CONFIRMED"); assert.equal(f.order.transactionId, invoiceId);
  assert.equal(f.events.filter(e => e === "commit-inventory").length, 1); assert.equal(f.events.filter(e => e === "notification").length, 1);
});
test("forged callback success cannot override a pending provider invoice", async () => {
  const f = fixture({ remoteStatus: "PENDING" }); await f.service.initializePortposOrder(4);
  const result = await f.service.reconcilePortposPayment(f.payment().externalId, new Request("https://test-shop.example/?status=ACCEPTED"), true);
  assert.equal(result.status, "pending"); assert.equal(f.order.paymentStatus, "UNPAID"); assert.ok(!f.events.includes("commit-inventory"));
  assert.match(f.requests.at(-1).url, /\/invoice\/ipn\//);
});
test("amount/currency mismatch and changed order total block settlement without touching inventory", async () => {
  for (const options of [{ remoteAmount: "101.00" }, { remoteCurrency: "USD" }]) {
    const f = fixture(options); await f.service.initializePortposOrder(4);
    await assert.rejects(f.service.reconcilePortposPayment(f.payment().externalId));
    assert.equal(f.order.paymentStatus, "UNPAID"); assert.ok(!f.events.includes("commit-inventory"));
  }
  const f = fixture(); await f.service.initializePortposOrder(4); f.order.grand_total = new Prisma.Decimal(200);
  await assert.rejects(f.service.reconcilePortposPayment(f.payment().externalId)); assert.ok(!f.events.includes("commit-inventory"));
});
test("an edited/deleted gateway cannot strand verification of the original merchant's invoice", async () => {
  const f = fixture(); await f.service.initializePortposOrder(4);
  f.gateway.paymentGatewayData = secrets.normalizePortposSettings({ appKey: "new-app", secretKey: "new-secret", sandbox: false });
  assert.equal((await f.service.reconcilePortposPayment(f.payment().externalId)).status, "success");
  assert.ok(Buffer.from(f.requests.at(-1).init.headers.Authorization.slice(7), "base64").toString().startsWith("test-app:"));
});
test("missing reservations block invoice creation, and changed snapshots block fulfillment", async () => {
  const missing = fixture({ missingInventory: true }); await assert.rejects(missing.service.initializePortposOrder(4)); assert.equal(missing.requests.length, 0);
  const f = fixture(); await f.service.initializePortposOrder(4); f.payment().paymentGatewayData.inventorySnapshot = { variants: [[99, 1, 1]], bundles: [] };
  await assert.rejects(f.service.reconcilePortposPayment(f.payment().externalId)); assert.ok(!f.events.includes("commit-inventory"));
});
