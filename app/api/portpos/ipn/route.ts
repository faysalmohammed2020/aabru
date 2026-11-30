import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PortposError, reconcilePortposPayment } from "@/lib/portpos";
import { portposObject } from "@/lib/portpos-settings";
import { portposMoney, validPortposReference } from "@/lib/portpos-core";
import { portposErrorResponse, readPortposBody } from "@/lib/portpos-http";
import { rateLimitRequest } from "@/lib/request-security";
import { revalidateStorefrontCatalog } from "@/lib/storefront-catalog-cache";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    const limit = await rateLimitRequest(request, { scope: "portpos-ipn", limit: 60, windowMs: 60000 });
    if (!limit.allowed) throw new PortposError("Too many callbacks", 429);
    const body = await readPortposBody(request);
    if (!validPortposReference(body.reference)) throw new PortposError("Invalid PortPos reference", 400);
    const payment = await prisma.payment.findUnique({ where: { externalId: body.reference } });
    if (!payment || payment.provider !== "PORTPOS" || body.invoice !== portposObject(payment.paymentGatewayData).invoiceId ||
        portposMoney(body.amount) !== portposMoney(payment.amount?.toString())) throw new PortposError("Callback invoice or amount did not match", 400);
    // Never trust callback status; use the authenticated IPN validation endpoint.
    const result = await reconcilePortposPayment(body.reference, request, true);
    revalidateStorefrontCatalog();
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return portposErrorResponse(error); }
}
