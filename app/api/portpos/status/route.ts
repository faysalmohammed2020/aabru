import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { reconcilePortposPayment, PortposError } from "@/lib/portpos";
import { authorizePortposOrder, clearPortposPending, portposErrorResponse, readPortposBody, requirePortposSameOrigin } from "@/lib/portpos-http";
import { rateLimitRequest } from "@/lib/request-security";
import { attachPaymentResult } from "@/lib/payment-result";
import { revalidateStorefrontCatalog } from "@/lib/storefront-catalog-cache";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    requirePortposSameOrigin(request);
    const order = await authorizePortposOrder(await readPortposBody(request), true);
    const limit = await rateLimitRequest(request, { scope: "portpos-status", identifier: `order:${order.id}`, limit: 15, windowMs: 60000 });
    if (!limit.allowed) throw new PortposError("Too many payment verification requests", 429);
    const payment = await prisma.payment.findFirst({ where: { orderId: order.id, provider: "PORTPOS" }, orderBy: { id: "desc" } });
    if (!payment?.externalId) throw new PortposError("PortPos payment attempt not found", 404);
    const result = await reconcilePortposPayment(payment.externalId, request);
    revalidateStorefrontCatalog();
    const response = NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
    if (result.status === "success") clearPortposPending(response);
    return attachPaymentResult(response, payment.externalId, "PORTPOS");
  } catch (error) { return portposErrorResponse(error); }
}
