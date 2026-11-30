import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";
import { authorizePortposOrder, clearPortposPending, portposPendingCookie, portposErrorResponse, readPortposBody, requirePortposSameOrigin } from "@/lib/portpos-http";
import { transitionOrderStatusWithInventory } from "@/lib/order-inventory-lifecycle";
import { syncCommissionEntriesForOrderStatus } from "@/lib/business-network/commission";
import { attachPaymentResult } from "@/lib/payment-result";
import { PortposError } from "@/lib/portpos-core";
import { rateLimitRequest } from "@/lib/request-security";
import { revalidateStorefrontCatalog } from "@/lib/storefront-catalog-cache";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  try {
    const pending = portposPendingCookie(request);
    if (!pending) return NextResponse.json({ pending: null }, { headers: { "Cache-Control": "private, no-store" } });
    const order = await authorizePortposOrder(pending);
    if (order.paymentStatus === "PAID") {
      const payment = await prisma.payment.findFirst({ where: { orderId: order.id, provider: "PORTPOS", status: "CAPTURED" } });
      if (payment?.externalId) return attachPaymentResult(clearPortposPending(NextResponse.json({ pending: null, completed: true })), payment.externalId, "PORTPOS");
    }
    if (order.paymentStatus === "UNPAID" && ["PENDING", "CONFIRMED"].includes(order.status)) return NextResponse.json({ pending: { orderId: order.id } }, { headers: { "Cache-Control": "private, no-store" } });
    return clearPortposPending(NextResponse.json({ pending: null }));
  } catch { return NextResponse.json({ pending: null }, { headers: { "Cache-Control": "private, no-store" } }); }
}
export async function DELETE(request: NextRequest) {
  try {
    requirePortposSameOrigin(request);
    const order = await authorizePortposOrder(await readPortposBody(request));
    const limit = await rateLimitRequest(request, { scope: "portpos-close", identifier: `order:${order.id}`, limit: 10, windowMs: 60000 });
    if (!limit.allowed) throw new PortposError("Too many requests", 429);
    const status = await prisma.$transaction(async tx => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${order.id} FOR UPDATE`);
      const current = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
      if (current.paymentStatus === "PAID") throw new PortposError("This order is paid. Verify payment to view the result.", 409);
      if (!["PENDING", "CONFIRMED"].includes(current.status)) return "closed";
      const active = await tx.payment.count({ where: { orderId: order.id, status: { in: ["INITIATED", "AUTHORIZED", "CAPTURED"] } } });
      if (active) return "detached";
      await transitionOrderStatusWithInventory({ tx, orderId: order.id, nextStatus: "CANCELLED", reason: `Customer closed PortPos checkout for order #${order.id}`,
        allowedTransitions: { PENDING: ["CANCELLED"], CONFIRMED: ["CANCELLED"] } });
      await syncCommissionEntriesForOrderStatus({ tx, orderId: order.id, orderStatus: "CANCELLED", request });
      return "cancelled";
    });
    revalidateStorefrontCatalog();
    return clearPortposPending(NextResponse.json({ status, message: status === "detached"
      ? "Checkout closed. The existing PortPos attempt remains pending verification. Do not pay its old payment link."
      : "Checkout cancelled. You can choose another payment method." }));
  } catch (error) { return portposErrorResponse(error); }
}
