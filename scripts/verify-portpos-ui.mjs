// Local, isolated admin UI verification. Fake keys remain disabled. No provider calls.
import "../lib/prisma-script-env.mjs";
import { createPrismaAdapter } from "../lib/prisma-adapter.mjs";
import { decryptPortposCredentials } from "../lib/portpos-secrets.ts";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, relative } from "node:path";
import bcrypt from "bcryptjs";
import assert from "node:assert/strict";
const { PrismaClient } = createRequire(import.meta.url)("../generated/prisma");
const db = new PrismaClient({ adapter: createPrismaAdapter() });
const base = new URL(process.argv[2] || "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
const messages = JSON.parse(await readFile("messages/en.json", "utf8"));
const labels = messages.AdminPaymentGateway.actions;
const output = resolve("artifacts/portpos-integration"); await mkdir(output, { recursive: true });
const jar = new Map(); const checks = [];
const appKey = `audit-${randomUUID()}`; const secretKey = randomUUID();
let user; let gatewayId; let socket; let child; let profile; let command;
const startedAt = new Date();
const delay = ms => new Promise(done => setTimeout(done, ms));
async function http(path, init = {}) {
  const response = await fetch(new URL(path, base), { ...init, redirect: "manual", signal: AbortSignal.timeout(45000),
    headers: { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), Origin: base.origin, ...init.headers } });
  for (const cookie of response.headers.getSetCookie()) { const pair = cookie.split(";")[0]; const i = pair.indexOf("="); jar.set(pair.slice(0, i), pair.slice(i + 1)); }
  return response;
}
function pass(name) { checks.push(name); console.log("PASS:", name); }
async function ownGateway() {
  const records = await db.payment.findMany({ where: { orderId: null, createdAt: { gte: startedAt }, paymentGatewayData: { path: ["type"], equals: "PORTPOS" } } });
  return records.find(record => { try { return decryptPortposCredentials(record.paymentGatewayData.credentialsEncrypted).appKey === appKey; } catch { return false; } });
}
try {
  const rejected = await fetch(new URL("/api/portpos/init", base), { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://untrusted.example" }, body: "{}" });
  assert.equal(rejected.status, 403); pass("Foreign-origin initialization is rejected");
  const anonymous = await fetch(new URL("/api/portpos/init", base), { method: "POST", headers: { "Content-Type": "application/json", Origin: base.origin }, body: '{"orderId":1}' });
  assert.equal(anonymous.status, 401); pass("Unauthenticated initialization is rejected before touching an order");
  const invalidReturn = await fetch(new URL("/api/portpos/return?r=PP4_1234567890abcdef&s=invalid", base));
  assert.equal(invalidReturn.status, 400); pass("Unsigned payment return cannot claim success");
  const role = await db.role.findFirst({ where: { name: "superadmin", deletedAt: null }, select: { id: true } }); assert.ok(role, "An existing superadmin role is required");
  const password = randomUUID();
  user = await db.user.create({ data: { name: "Temporary PortPos UI verification", email: `portpos-${randomUUID().slice(0, 8)}@example.invalid`, role: "admin", passwordHash: await bcrypt.hash(password, 10),
    userRoles: { create: { roleId: role.id, scopeType: "GLOBAL" } } } });
  const { csrfToken } = await (await http("/api/auth/csrf")).json();
  const login = await http("/api/auth/callback/credentials", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ csrfToken, email: user.email, password, json: "true", callbackUrl: base.origin }) });
  assert.equal(login.status, 200);
  const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync); assert.ok(edge);
  profile = await mkdtemp(join(tmpdir(), "aabru-portpos-audit-"));
  child = spawn(edge, ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-extensions", `--user-data-dir=${profile}`, "--remote-debugging-port=9241", "about:blank"], { windowsHide: true, stdio: "ignore" });
  let target;
  for (let i = 0; i < 60; i++) { try { target = (await (await fetch("http://127.0.0.1:9241/json/list")).json()).find(t => t.type === "page"); if (target) break; } catch {} await delay(200); }
  assert.ok(target); socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, reject) => { socket.addEventListener("open", done, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let sequence = 0; const pending = new Map(); const runtimeErrors = []; let unexpectedInit = false;
  command = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence; const timer = setTimeout(() => { pending.delete(id); reject(new Error("DevTools timeout: " + method)); }, 45000);
    pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params }));
  });
  socket.addEventListener("message", async event => {
    const message = JSON.parse(event.data);
    if (message.id) { const task = pending.get(message.id); if (!task) return; pending.delete(message.id); clearTimeout(task.timer); if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result); }
    if (message.method === "Runtime.exceptionThrown") runtimeErrors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    if (message.method === "Network.requestWillBeSent" && message.params.request.url.endsWith("/api/portpos/init")) unexpectedInit = true;
    if (message.method === "Fetch.requestPaused") {
      const id = message.params.requestId;
      try {
        const raw = await command("Fetch.getResponseBody", { requestId: id });
        const data = JSON.parse(raw.base64Encoded ? Buffer.from(raw.body, "base64").toString() : raw.body);
        data.gateways = [
          { id: gatewayId, paymentGatewayData: { type: "PORTPOS", sandbox: true } },
          ...["SSLCOMMERZ", "EPS", "AIBL_WALLET"].map((type, index) => ({ id: 900000 + index, paymentGatewayData: { type } })),
          ...["Bkash", "Nagot"].map((channel, index) => ({ id: 900010 + index, paymentGatewayData: { type: "MANUAL", channel } })),
        ];
        await command("Fetch.fulfillRequest", { requestId: id, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "application/json" }], body: Buffer.from(JSON.stringify(data)).toString("base64") });
      } catch { await command("Fetch.continueRequest", { requestId: id }).catch(() => {}); }
    }
  });
  const evaluate = async expression => { const value = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (value.exceptionDetails) throw new Error(value.exceptionDetails.exception?.description || "Browser evaluation failed"); return value.result.value; };
  async function wait(expression) { for (let i = 0; i < 120; i++) { if (await evaluate(expression)) return; await delay(250); } throw new Error("Browser condition not reached: " + expression); }
  const clickText = text => evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!b)throw new Error('Button missing');b.click()})()`);
  const fill = (id, value) => evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});if(!e)throw new Error('Input missing');const p=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  async function screenshot(name) { const image = await command("Page.captureScreenshot", { format: "png" }); await writeFile(join(output, name), Buffer.from(image.data, "base64")); }
  await command("Page.enable"); await command("Runtime.enable"); await command("Network.enable");
  for (const [name, value] of jar) await command("Network.setCookie", { name, value, url: base.origin, path: "/" });
  await command("Emulation.setDeviceMetricsOverride", { width: 1365, height: 1000, deviceScaleFactor: 1, mobile: false });
  await command("Page.navigate", { url: new URL("/admin/settings", base).href });
  await wait(`!!document.querySelector('[role="tab"][id$="-trigger-payments"]')`);
  const tab = await evaluate(`(()=>{const r=document.querySelector('[role="tab"][id$="-trigger-payments"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await command("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, ...tab });
  await command("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, ...tab });
  await wait(`!![...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(labels.addGateway)})`);
  await clickText(labels.addGateway); await wait(`!!document.querySelector('#gatewayType')`);
  await evaluate(`(()=>{const e=document.querySelector('#gatewayType');e.value='PORTPOS';e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await wait(`!!document.querySelector('#portpos-app-key')`);
  await fill("portpos-app-key", appKey); await fill("portpos-secret-key", secretKey);
  await screenshot("admin-portpos-form.png");
  await clickText(labels.createGateway);
  let saved;
  for (let i = 0; i < 80; i++) { saved = await ownGateway(); if (saved) break; await delay(250); }
  assert.ok(saved, "PortPos form did not create the disabled fixture gateway"); gatewayId = saved.id;
  assert.equal(saved.paymentGatewayData.isActive, false);
  assert.ok(!JSON.stringify(saved.paymentGatewayData).includes(appKey)); assert.ok(!JSON.stringify(saved.paymentGatewayData).includes(secretKey));
  const adminData = await (await http("/api/payment")).json(); const safe = adminData.payments.find(p => p.id === gatewayId);
  assert.equal(safe.paymentGatewayData.hasCredentials, true); assert.ok(!("credentialsEncrypted" in safe.paymentGatewayData));
  pass("Real Add New Gateway form saves encrypted PortPos keys and admin API redacts them");
  const publicData = await (await http("/api/payment-gateways")).json(); assert.ok(!publicData.gateways.some(g => g.id === gatewayId));
  pass("Disabled fixture gateway remains hidden from public checkout");
  await wait(`!!document.querySelector('[data-payment-gateway-id="${gatewayId}"]')`);
  await evaluate(`document.querySelector('[data-payment-gateway-id="${gatewayId}"] button[aria-label=${JSON.stringify(labels.editGateway)}]').click()`);
  await wait(`!!document.querySelector('#portpos-app-key')`);
  assert.equal(await evaluate(`document.querySelector('#portpos-app-key').value`), "");
  assert.equal(await evaluate(`document.querySelector('#portpos-secret-key').value`), "");
  await clickText(labels.updateGateway); await wait(`!document.querySelector('#portpos-app-key')`);
  assert.equal((await db.payment.findUniqueOrThrow({ where: { id: gatewayId } })).paymentGatewayData.credentialsEncrypted, saved.paymentGatewayData.credentialsEncrypted);
  pass("Editing keeps both secret inputs empty and preserves saved credentials on blank update");
  const product = await db.product.findFirst({ where: { available: true, deleted: false, type: "PHYSICAL", variants: { some: { active: true } } }, select: { id: true, name: true, image: true, variants: { where: { active: true }, take: 1, select: { id: true, price: true } } } }); assert.ok(product);
  const cart = [{ id: product.id, productId: product.id, variantId: product.variants[0].id, name: product.name, image: product.image || "/placeholder.svg", price: Number(product.variants[0].price), quantity: 1 }];
  await evaluate(`localStorage.setItem('cartItems',${JSON.stringify(JSON.stringify(cart))})`);
  // The disabled fixture is injected only into this isolated browser's public
  // metadata response. Other users never see a fake enabled gateway.
  await command("Fetch.enable", { patterns: [{ urlPattern: "*/api/payment-gateways*", requestStage: "Response" }] });
  await command("Page.navigate", { url: new URL("/ecommerce/checkout", base).href });
  await wait(`!!document.querySelector('#deliveryAddress')`);
  await fill("name", ""); await fill("mobile", "");
  await fill("deliveryAddress", "Temporary UI verification address");
  await clickText(messages.StorefrontCommerce.checkout.nextStep);
  assert.equal(await evaluate(`!!document.querySelector('#name:invalid') && !document.querySelector('input[name="payment_method"]')`), true);
  await fill("name", user.name); await fill("mobile", "invalid-phone");
  await clickText(messages.StorefrontCommerce.checkout.nextStep);
  assert.equal(await evaluate(`!!document.querySelector('#mobile:invalid') && !document.querySelector('input[name="payment_method"]')`), true);
  pass("Details step blocks missing name/mobile and invalid phone before payment navigation");
  await fill("name", user.name); await fill("mobile", "01700000000"); await fill("email", user.email);
  await fill("location", "Dhaka"); await fill("deliveryAddress", "Temporary UI verification address");
  await clickText(messages.StorefrontCommerce.checkout.nextStep);
  await wait(`!![...document.querySelectorAll('input[name="payment_method"]')].find(e=>e.closest('label').textContent.includes('PortPos'))`);
  await evaluate(`[...document.querySelectorAll('input[name="payment_method"]')].find(e=>e.closest('label').textContent.includes('PortPos')).click()`);
  await wait(`!!document.querySelector('#eps-postcode')`);
  assert.equal(await evaluate(`document.querySelector('#eps-postcode').maxLength`), 8);
  assert.equal(await evaluate(`document.querySelector('#eps-email').maxLength`), 50);
  await evaluate(`document.querySelector('#checkout-legal-consent').click()`);
  await evaluate(`document.querySelector('#eps-postcode').form.requestSubmit()`);
  assert.equal(await evaluate(`document.querySelector('#eps-postcode').validity.valueMissing`), true);
  await fill("eps-postcode", "12");
  assert.equal(await evaluate(`document.querySelector('#eps-postcode').checkValidity()`), false);
  await fill("eps-postcode", "1207");
  assert.equal(await evaluate(`document.querySelector('#eps-postcode').form.checkValidity()`), true);
  pass("Payment step blocks missing/short PortPos postcode and accepts completed billing fields");
  await wait(`Array.from(document.querySelectorAll('img[src^="/payment-logos/"]')).length === 6 && Array.from(document.querySelectorAll('img[src^="/payment-logos/"]')).every(image => image.complete && image.naturalWidth > 0)`);
  assert.equal(await evaluate(`[...document.querySelectorAll('input[name="payment_method"]')].length`), 7);
  pass("All six default provider logos load with Cash on Delivery and branded wallet names");
  await screenshot("checkout-portpos-fields.png");
  await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evaluate(`document.querySelector('input[name="payment_method"]').closest('fieldset').scrollIntoView({block:'start'})`);
  assert.equal(await evaluate(`document.documentElement.scrollWidth <= window.innerWidth`), true);
  await screenshot("checkout-payment-mobile.png");
  pass("Mobile payment cards fit a 390px viewport without horizontal overflow");
  assert.equal(unexpectedInit, false, "UI verification must never initialize a provider invoice");
  assert.deepEqual(runtimeErrors, []);
  pass("Checkout shows PortPos billing email/postcode fields without any payment/provider request");
  await writeFile(join(output, "ui-verification.json"), JSON.stringify({ passed: true, checks, runtimeErrors, timestamp: new Date().toISOString() }, null, 2));
} catch (error) {
  if (command) {
    try { const shot = await command("Page.captureScreenshot", { format: "png" }); await writeFile(join(output, "ui-failure.png"), Buffer.from(shot.data, "base64")); } catch {}
  }
  throw error;
} finally {
  if (command) await command("Browser.close").catch(() => {});
  socket?.close(); child?.kill();
  const own = gatewayId ? await db.payment.findUnique({ where: { id: gatewayId } }) : await ownGateway();
  if (own && decryptPortposCredentials(own.paymentGatewayData.credentialsEncrypted).appKey === appKey) await db.payment.delete({ where: { id: own.id } });
  if (user) {
    await db.cartItem.deleteMany({ where: { userId: user.id } }); await db.customerNotification.deleteMany({ where: { userId: user.id } });
    await db.activityLog.deleteMany({ where: { userId: user.id } }); await db.userRole.deleteMany({ where: { userId: user.id } }); await db.user.delete({ where: { id: user.id } });
  }
  await db.$disconnect();
  if (profile) { await delay(600); const checked = relative(resolve(tmpdir()), resolve(profile)); if (checked.startsWith("aabru-portpos-audit-") && !checked.includes("..") && !checked.includes("/") && !checked.includes("\\")) await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => {}); }
  console.log("Temporary gateway, user, cart, roles and test activity removed. No invoice or charge was created.");
}
