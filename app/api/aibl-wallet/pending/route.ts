import { NextRequest, NextResponse } from "next/server";
import { aiblPendingCookie, authorizeAiblOrder, clearAiblPending, requireAiblSameOrigin, readAiblBody, aiblErrorResponse } from "@/lib/aibl-wallet-http";
import { prisma } from "@/lib/prisma";
import { attachPaymentResult } from "@/lib/payment-result";
import { cancelAiblCheckout } from "@/lib/aibl-checkout-cancellation";
import { transitionOrderStatusWithInventory } from "@/lib/order-inventory-lifecycle";
import { syncCommissionEntriesForOrderStatus } from "@/lib/business-network/commission";
import { revalidateStorefrontCatalog } from "@/lib/storefront-catalog-cache";
import { rateLimitRequest } from "@/lib/request-security";
import { AiblWalletError } from "@/lib/aibl-wallet";
export const runtime = "nodejs";
export async function DELETE(request: NextRequest) {
  try {
    requireAiblSameOrigin(request);
    const limit = await rateLimitRequest(request, { scope: "aibl-wallet-cancel-checkout", limit: 10, windowMs: 60000 });
    if (!limit.allowed) throw new AiblWalletError("Too many cancellation requests. Please try again shortly.", 429);
    const body = await readAiblBody(request);
    const order = await authorizeAiblOrder(request, body);
    const status = await prisma.$transaction(async (tx) => cancelAiblCheckout(tx, order.id, async () => {
      await transitionOrderStatusWithInventory({ tx, orderId: order.id, nextStatus: "CANCELLED",
        reason: `Order #${order.id} customer cancelled AIBL checkout`,
        allowedTransitions: { PENDING: ["CANCELLED"], CONFIRMED: ["CANCELLED"] } });
      await syncCommissionEntriesForOrderStatus({ tx, orderId: order.id, orderStatus: "CANCELLED", request });
    }));
    if (status === "paid") throw new AiblWalletError("This order is already paid. Verify payment to view the result.", 409);
    revalidateStorefrontCatalog();
    return clearAiblPending(NextResponse.json({ status, message: status === "detached"
      ? `Checkout closed. You can choose another gateway. The existing AIBL attempt for order #${order.id} remains pending verification; do not pay its old payment link.`
      : "Payment checkout cancelled. You can choose another gateway." }, { headers: { "Cache-Control": "private, no-store" } }));
  } catch (error) { return aiblErrorResponse(error); }
}
export async function GET(request: NextRequest) {
  try {
    const pending = aiblPendingCookie(request);
    const order = pending ? await authorizeAiblOrder(request, { orderId: pending.orderId }) : null;
    if (order?.paymentStatus === "PAID") {
      const payment = await prisma.payment.findFirst({ where: { orderId: order.id, provider: "AIBL_WALLET", status: "CAPTURED" }, select: { externalId: true } });
      if (payment?.externalId) return attachPaymentResult(clearAiblPending(NextResponse.json({ pending: null, completed: true })), payment.externalId, "AIBL_WALLET");
    }
    return NextResponse.json({ pending: order && order.paymentStatus === "UNPAID" && ["PENDING", "CONFIRMED"].includes(order.status)
      ? { orderId: order.id } : null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ pending: null }, { headers: { "Cache-Control": "private, no-store" } }); }
}
