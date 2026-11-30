import { createHash } from "node:crypto";
import { portposObject } from "./portpos-settings";

export class PortposError extends Error {
  constructor(message: string, readonly status = 502) { super(message); this.name = "PortposError"; }
}
export class PortposInitializationRejected extends PortposError {
  constructor() { super("PortPos rejected initialization. Check the merchant keys and billing details before retrying.", 400); }
}
export function portposMoney(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value);
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, cents = ""] = text.split(".");
  const amount = BigInt(whole) * 100n + BigInt(cents.padEnd(2, "0"));
  if (amount < 10n || amount > 9999999900n) return null;
  return `${BigInt(whole)}.${cents.padEnd(2, "0")}`;
}
export function portposAuthorization(appKey: string, secretKey: string, timestamp = Math.floor(Date.now() / 1000)) {
  const digest = createHash("md5").update(secretKey + timestamp).digest("hex");
  return `Bearer ${Buffer.from(`${appKey}:${digest}`, "utf8").toString("base64")}`;
}
export function validPortposInvoice(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{6,100}$/.test(value);
}
export function validPortposReference(value: unknown): value is string {
  return typeof value === "string" && /^PP\d{1,10}_[a-f0-9]{16}$/.test(value);
}
export function portposHostedUrl(invoiceId: string, sandbox: boolean) {
  if (!validPortposInvoice(invoiceId)) throw new PortposError("Invalid PortPos invoice reference", 409);
  return `https://${sandbox ? "ppv2" : "payment"}.portpos.com/v2/invoice/${encodeURIComponent(invoiceId)}`;
}
export function validatePortposInvoice(payload: unknown, expected: { invoiceId?: string; reference: string; amount: string; currency: string }) {
  const root = portposObject(payload); const data = portposObject(root.data); const order = portposObject(data.order);
  if (root.result !== "success" || !validPortposInvoice(data.invoice_id) ||
      (expected.invoiceId && data.invoice_id !== expected.invoiceId) || data.reference !== expected.reference ||
      portposMoney(order.amount) !== expected.amount || order.currency !== expected.currency || typeof order.status !== "string") {
    throw new PortposError("PortPos invoice amount, currency or reference did not match. Verify the existing payment before retrying.", 409);
  }
  return { invoiceId: data.invoice_id, reference: data.reference as string, amount: expected.amount, currency: expected.currency,
    status: order.status, accepted: order.status === "ACCEPTED" };
}
type BillingOrder = { id?: number; name: string; email: string | null; phone_number: string; country: string; district: string; area: string; address_details: string };
export function validatePortposBilling(order: BillingOrder, postcode: string) {
  const country = /^Bangladesh$/i.test(order.country.trim()) ? "BD" : order.country.trim().toUpperCase();
  const name = order.name.trim(); const email = order.email?.trim() ?? ""; const phone = order.phone_number.trim();
  if (name.length < 2 || name.length > 50 || email.length > 50 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\+?[\d -]{9,15}$/.test(phone) || postcode.trim().length < 3 || postcode.trim().length > 8 ||
      !/^[A-Z]{2,3}$/.test(country) || order.address_details.trim().length < 2 || order.address_details.length > 200 ||
      order.district.trim().length < 2 || order.district.length > 50 || order.area.trim().length < 2 || order.area.length > 200) {
    throw new PortposError("PortPos requires a valid name, email, phone, address, country code and postcode (3-8 characters).", 400);
  }
  return { name, email, phone, address: { street: order.address_details.trim(), city: order.area.trim(),
    state: order.district.trim(), zipcode: postcode.trim(), country } };
}
export function buildPortposInvoiceBody(order: BillingOrder, postcode: string, input: { amount: string; currency: string; reference: string; redirectUrl: string; ipnUrl: string }) {
  if (!portposMoney(input.amount) || !/^[A-Z]{3}$/.test(input.currency) || !validPortposReference(input.reference) || input.redirectUrl.length > 200 || input.ipnUrl.length > 200) {
    throw new PortposError("Order amount or callback configuration is not supported by PortPos", 400);
  }
  return { order: { amount: input.amount, currency: input.currency, reference: input.reference,
    redirect_url: input.redirectUrl, ipn_url: input.ipnUrl, validity: 900 },
    product: { name: `Aabru order #${order.id}`, description: `Payment for Aabru order #${order.id}` },
    billing: { customer: validatePortposBilling(order, postcode) } };
}
