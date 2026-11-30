import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "./auth";
import { prisma } from "./prisma";
import { getAccessContext } from "./rbac";
import { createPaymentInitToken, verifyPaymentInitToken } from "./sslcommerz";
import { isSameOriginRequest } from "./request-origin";
import { portposGatewayId, portposObject } from "./portpos-settings";
import { PortposError } from "./portpos-core";
const cookieName = "portpos_pending";
export function requirePortposSameOrigin(request: Request) {
  if (!isSameOriginRequest(request)) throw new PortposError("Same-origin payment request required", 403);
}
export async function readPortposBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new PortposError("Payment body is required", 400);
  const chunks: Uint8Array[] = []; let bytes = 0;
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > 8192) { await reader.cancel(); throw new PortposError("Payment request exceeds 8 KB", 413); }
      chunks.push(part.value);
    }
    const raw = Buffer.concat(chunks).toString("utf8");
    const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (type === "application/json") {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      return portposObject(parsed);
    }
    if (type === "application/x-www-form-urlencoded") {
      const result: Record<string, unknown> = {};
      for (const [key, value] of new URLSearchParams(raw)) {
        if (Object.hasOwn(result, key) || key === "__proto__") throw new Error();
        result[key] = value;
      }
      return result;
    }
    throw new PortposError("Use JSON or form-urlencoded payment data", 415);
  } catch (error) {
    if (error instanceof PortposError) throw error;
    throw new PortposError("Invalid payment request body", 400);
  } finally { reader.releaseLock(); }
}
export function portposPendingCookie(request: NextRequest) {
  const raw = request.cookies.get(cookieName)?.value || "";
  if (!/^\d{1,10}\.\d{13}\.[A-Za-z0-9_-]{43}$/.test(raw)) return null;
  const index = raw.indexOf("."); const orderId = Number(raw.slice(0, index));
  return verifyPaymentInitToken(orderId, raw.slice(index + 1)) ? { orderId } : null;
}
export function attachPortposPending<T extends NextResponse>(response: T, orderId: number) {
  const token = createPaymentInitToken(orderId, 86400000);
  if (token) response.cookies.set(cookieName, `${orderId}.${token}`, { httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/api/portpos", maxAge: 86400 });
  response.headers.set("Cache-Control", "private, no-store"); return response;
}
export function clearPortposPending<T extends NextResponse>(response: T) {
  response.cookies.set(cookieName, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/portpos", maxAge: 0 });
  return response;
}
export async function authorizePortposOrder(body: Record<string, unknown>, allowAdmin = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new PortposError("Please sign in to manage this payment", 401);
  const orderId = Number(body.orderId);
  if (!Number.isSafeInteger(orderId) || orderId <= 0) throw new PortposError("Valid orderId is required", 400);
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || !portposGatewayId(order.payment_method)) throw new PortposError("PortPos order not found", 404);
  const access = await getAccessContext(session.user);
  const admin = allowAdmin && (access.hasGlobal("settings.payment.manage") || access.hasGlobal("settings.manage"));
  if (order.userId !== session.user.id && !admin) throw new PortposError("Forbidden", 403);
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { banned: true } });
  if (!user || user.banned) throw new PortposError("Account access is unavailable", 403);
  return order;
}
export function portposErrorResponse(error: unknown) {
  return NextResponse.json({ error: error instanceof PortposError ? error.message : "PortPos payment could not be confirmed. Verify the existing order before retrying." },
    { status: error instanceof PortposError ? error.status : 500, headers: { "Cache-Control": "private, no-store" } });
}
