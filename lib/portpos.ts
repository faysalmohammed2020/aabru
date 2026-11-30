import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";
import { portposObject, portposGatewayId } from "./portpos-settings";
import { portposConfiguration } from "./portpos-secrets";
import { PortposError, PortposInitializationRejected, portposAuthorization, portposMoney, validPortposInvoice, validPortposReference, portposHostedUrl, validatePortposInvoice, buildPortposInvoiceBody } from "./portpos-core";
import { resolvePaymentPublicOrigin } from "./payment-public-origin";
import { assertPortposReservations } from "./portpos-inventory";
import { commitOrderInventoryReservations } from "./inventory";
import { transitionOrderStatusWithInventory } from "./order-inventory-lifecycle";
import { syncCommissionEntriesForOrderStatus } from "./business-network/commission";
import { createOrderNotification } from "./order-notifications";
import { paymentFetch, recordPaymentEvent, type PaymentLogContext } from "./payment-control/telemetry";

export { PortposError };
export async function findPortposGateway(id: number | null, requireActive = true) {
  if (!id) return null;
  const gateway = await prisma.payment.findFirst({ where: { id, orderId: null } });
  const data = portposObject(gateway?.paymentGatewayData);
  if (!gateway || data.type !== "PORTPOS" || (requireActive && data.isActive !== true)) return null;
  return { gateway, config: portposConfiguration(data) };
}
export function portposPublicOrigin() {
  try { return resolvePaymentPublicOrigin(process.env); }
  catch { throw new PortposError("Configure PAYMENT_PUBLIC_URL with a public HTTPS origin for PortPos callbacks", 503); }
}
function callbackSignature(reference: string) {
  const secret = process.env.NEXTAUTH_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  if (!secret) throw new PortposError("Payment callback signing is not configured", 503);
  return createHmac("sha256", secret).update(`portpos-return:${reference}`).digest("base64url");
}
export function portposCallbackUrls(reference: string) {
  const origin = portposPublicOrigin();
  const redirect = new URL("/api/portpos/return", origin);
  redirect.searchParams.set("r", reference); redirect.searchParams.set("s", callbackSignature(reference));
  const ipnUrl = new URL("/api/portpos/ipn", origin).href;
  if (redirect.href.length > 200 || ipnUrl.length > 200) throw new PortposError("PortPos callback URL exceeds its 200-character limit", 503);
  return { redirectUrl: redirect.href, ipnUrl };
}
export function verifyPortposReturn(reference: string, signature: string) {
  if (!validPortposReference(reference) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return false;
  const expected = Buffer.from(callbackSignature(reference)); const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
async function portposRequest(config: NonNullable<Awaited<ReturnType<typeof findPortposGateway>>>["config"], path: string,
  context: PaymentLogContext, body?: unknown) {
  try {
    const response = await paymentFetch(context, body ? "INITIALIZE" : "VERIFY",
      `https://${config.sandbox ? "api-sandbox" : "api"}.portpos.com/payment/v2/invoice${path}`, {
        method: body ? "POST" : "GET", headers: { Authorization: portposAuthorization(config.appKey, config.secretKey),
          Accept: "application/json", "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}), cache: "no-store", redirect: "error", timeoutMs: 20000,
      });
    if (body && [400, 401, 403, 404, 422].includes(response.status)) throw new PortposInitializationRejected();
    if (!response.ok) throw new Error();
    const reader = response.body?.getReader(); if (!reader) throw new Error();
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const part = await reader.read(); if (part.done) break;
        size += part.value.byteLength;
        if (size > 65536) { await reader.cancel(); throw new Error(); }
        chunks.push(part.value);
      }
    } finally { reader.releaseLock(); }
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch (error) {
    if (error instanceof PortposInitializationRejected) throw error;
    throw new PortposError("PortPos could not confirm the request. Verify the existing payment before retrying.");
  }
}
const orderInclude = { orderItems: { include: { product: { select: { type: true, bundleFulfillmentMode: true } },
  bundleComponents: { include: { product: { select: { type: true } } } } } } } as const;

export async function initializePortposOrder(orderId: number, requestedGatewayId?: unknown) {
  const original = await prisma.order.findUnique({ where: { id: orderId } });
  const gatewayId = portposGatewayId(original?.payment_method);
  if (!original || !gatewayId || requestedGatewayId !== undefined && Number(requestedGatewayId) !== gatewayId) throw new PortposError("PortPos gateway does not match this order", 400);
  const found = await findPortposGateway(gatewayId);
  if (!found) throw new PortposError("PortPos gateway is unavailable", 503);
  const config = found.config;
  const reference = `PP${orderId}_${randomBytes(8).toString("hex")}`;
  const urls = portposCallbackUrls(reference);
  const attempt = await prisma.$transaction(async tx => {
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`);
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
    if (order.payment_method !== `PORTPOS:${gatewayId}` || order.paymentStatus !== "UNPAID" || !["PENDING", "CONFIRMED"].includes(order.status)) throw new PortposError("Order is not eligible for PortPos payment", 409);
    const active = await tx.payment.findFirst({ where: { orderId, status: { in: ["INITIATED", "AUTHORIZED", "CAPTURED"] } }, orderBy: { id: "desc" } });
    if (active) {
      const meta = portposObject(active.paymentGatewayData);
      if (active.provider === "PORTPOS" && active.status === "INITIATED" && validPortposInvoice(meta.invoiceId) &&
          meta.accountFingerprint === config.accountFingerprint && active.currency === order.currency &&
          active.amount?.equals(order.grand_total) && Date.now() - active.createdAt.getTime() < 900000) {
        return { reused: true as const, redirectUrl: portposHostedUrl(meta.invoiceId, config.sandbox), reference: active.externalId };
      }
      throw new PortposError("A payment attempt already exists. Verify its status before another attempt.", 409);
    }
    const amount = portposMoney(order.grand_total.toString());
    if (!amount) throw new PortposError("Order amount is outside PortPos limits", 400);
    const context = portposObject(order.commercialContext);
    const body = buildPortposInvoiceBody(order, String(context.portposPostcode || ""), { amount, currency: order.currency, reference, ...urls });
    const inventorySnapshot = await assertPortposReservations(tx, order);
    const payment = await tx.payment.create({ data: { orderId, provider: "PORTPOS", externalId: reference,
      amount, currency: order.currency, status: "INITIATED", paymentGatewayData: { type: "PORTPOS_TRANSACTION", gatewayId,
        sandbox: config.sandbox, accountFingerprint: config.accountFingerprint, inventoryMode: "RESERVATION", inventorySnapshot,
        merchantCredentialsEncrypted: String(portposObject(found.gateway.paymentGatewayData).credentialsEncrypted) } } });
    return { reused: false as const, payment, body, amount, currency: order.currency };
  });
  if (attempt.reused) return { redirectUrl: attempt.redirectUrl, tranId: attempt.reference, reused: true };
  const context: PaymentLogContext = { provider: "PORTPOS", paymentId: attempt.payment.id, orderId, transactionId: reference };
  // A durable attempt exists before this non-idempotent network operation.
  let payload: unknown;
  try { payload = await portposRequest(config, "", context, attempt.body); }
  catch (error) {
    if (error instanceof PortposInitializationRejected) {
      await prisma.$transaction(async tx => {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`);
        await tx.payment.updateMany({ where: { id: attempt.payment.id, status: "INITIATED" }, data: { status: "FAILED" } });
      });
    }
    throw error;
  }
  const invoice = validatePortposInvoice(payload, { reference, amount: attempt.amount, currency: attempt.currency });
  await prisma.$transaction(async tx => {
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`);
    await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${"portpos:invoice:" + invoice.invoiceId}, 0))::text AS "locked"`);
    const current = await tx.payment.findUniqueOrThrow({ where: { id: attempt.payment.id } });
    if (current.status !== "INITIATED") throw new PortposError("Payment changed during initialization; verify its status", 409);
    const duplicate = await tx.payment.findFirst({ where: { provider: "PORTPOS", id: { not: current.id },
      paymentGatewayData: { path: ["invoiceId"], equals: invoice.invoiceId } }, select: { id: true } });
    if (duplicate) throw new PortposError("PortPos invoice is already linked to another payment", 409);
    await tx.payment.update({ where: { id: current.id }, data: { paymentGatewayData: {
      ...portposObject(current.paymentGatewayData), invoiceId: invoice.invoiceId, initializedAt: new Date().toISOString(),
    } as Prisma.InputJsonObject } });
  });
  await recordPaymentEvent({ ...context, operation: "INITIALIZE", outcome: "SUCCESS" });
  return { redirectUrl: portposHostedUrl(invoice.invoiceId, config.sandbox), tranId: reference, reused: false };
}

export async function queryPortposPayment(payment: { id: number; orderId: number | null; externalId: string | null;
  amount: { toString(): string } | null; currency: string; paymentGatewayData: unknown }, ipn = false) {
  const meta = portposObject(payment.paymentGatewayData);
  const amount = portposMoney(payment.amount?.toString());
  if (!payment.orderId || !validPortposReference(payment.externalId) || !validPortposInvoice(meta.invoiceId) || !amount) throw new PortposError("PortPos attempt requires manual review", 409);
  // Pin the encrypted original merchant account to the durable attempt so an
  // edit/deletion race cannot strand an already-created invoice.
  const config = typeof meta.merchantCredentialsEncrypted === "string"
    ? portposConfiguration({ type: "PORTPOS", sandbox: meta.sandbox, credentialsEncrypted: meta.merchantCredentialsEncrypted })
    : (await findPortposGateway(Number(meta.gatewayId), false))?.config;
  if (!config || config.accountFingerprint !== meta.accountFingerprint) throw new PortposError("PortPos merchant settings changed; contact support to verify the original payment", 409);
  const path = ipn ? `/ipn/${encodeURIComponent(meta.invoiceId)}/${amount}` : `/${encodeURIComponent(meta.invoiceId)}`;
  const payload = await portposRequest(config, path, { provider: "PORTPOS", orderId: payment.orderId, paymentId: payment.id, transactionId: payment.externalId });
  return validatePortposInvoice(payload, { invoiceId: meta.invoiceId, reference: payment.externalId, amount, currency: payment.currency });
}

export async function reconcilePortposPayment(reference: string, request?: Request, ipn = false) {
  const payment = validPortposReference(reference) ? await prisma.payment.findUnique({ where: { externalId: reference } }) : null;
  if (!payment?.orderId || payment.provider !== "PORTPOS") throw new PortposError("PortPos payment not found", 404);
  const verified = await queryPortposPayment(payment, ipn);
  const context: PaymentLogContext = { provider: "PORTPOS", orderId: payment.orderId, paymentId: payment.id, transactionId: reference };
  const result = await prisma.$transaction(async tx => {
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${payment.orderId!} FOR UPDATE`);
    const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
    const meta = portposObject(current.paymentGatewayData);
    const order = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId! }, include: orderInclude });
    if (current.provider !== "PORTPOS" || current.externalId !== reference || current.orderId !== order.id || meta.invoiceId !== verified.invoiceId ||
        meta.accountFingerprint !== portposObject(payment.paymentGatewayData).accountFingerprint || !current.amount?.equals(order.grand_total) ||
        current.currency !== order.currency || current.currency !== verified.currency || current.amount.toString() !== payment.amount?.toString()) throw new PortposError("PortPos payment changed during verification; manual review required", 409);
    if (current.status === "CAPTURED" && order.paymentStatus === "PAID") return { status: "success", message: "Payment already verified" };
    if (!["INITIATED", "AUTHORIZED"].includes(current.status) || order.paymentStatus !== "UNPAID" ||
        !["PENDING", "CONFIRMED"].includes(order.status) || order.payment_method !== `PORTPOS:${meta.gatewayId}`) throw new PortposError("Order is no longer eligible for PortPos settlement", 409);
    if (!verified.accepted) {
      await tx.payment.update({ where: { id: current.id }, data: { paymentGatewayData: { ...meta, lastCheckedAt: new Date().toISOString() } as Prisma.InputJsonObject } });
      return { status: "pending", message: "PortPos has not confirmed a successful payment. Verify this order before paying again." };
    }
    const other = await tx.payment.findFirst({ where: { orderId: order.id, id: { not: current.id }, status: "CAPTURED" }, select: { id: true } });
    if (other) throw new PortposError("Another payment has already captured this order; contact support", 409);
    const inventorySnapshot = await assertPortposReservations(tx, order);
    if (JSON.stringify(inventorySnapshot) !== JSON.stringify(meta.inventorySnapshot)) throw new PortposError("PortPos inventory reservations changed; manual review required", 409);
    await commitOrderInventoryReservations({ tx, orderId: order.id, reason: `Order #${order.id} PortPos verified payment` });
    await tx.payment.update({ where: { id: current.id }, data: { status: "CAPTURED", paymentGatewayData: {
      ...meta, verifiedAt: new Date().toISOString(), verifiedStatus: "ACCEPTED",
    } as Prisma.InputJsonObject } });
    await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "PAID", transactionId: verified.invoiceId } });
    if (order.status === "PENDING") {
      await transitionOrderStatusWithInventory({ tx, orderId: order.id, nextStatus: "CONFIRMED", reason: `Order #${order.id} PortPos payment verified` });
      await syncCommissionEntriesForOrderStatus({ tx, orderId: order.id, orderStatus: "CONFIRMED", request });
    }
    await createOrderNotification({ tx, userId: order.userId, orderId: order.id, title: "Payment received",
      message: `PortPos payment for order #${order.id} was verified.`, metadata: { event: "ORDER_PAYMENT_STATUS_CHANGED", to: "PAID" } });
    return { status: "success", message: "PortPos payment verified successfully" };
  });
  await recordPaymentEvent({ ...context, operation: "SETTLEMENT", outcome: result.status === "pending" ? "PENDING" : result.message === "Payment already verified" ? "DUPLICATE" : "SUCCESS" });
  return result;
}
