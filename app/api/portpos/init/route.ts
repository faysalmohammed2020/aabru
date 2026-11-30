import { NextRequest, NextResponse } from "next/server";
import { initializePortposOrder, PortposError } from "@/lib/portpos";
import { attachPortposPending, authorizePortposOrder, portposErrorResponse, readPortposBody, requirePortposSameOrigin } from "@/lib/portpos-http";
import { rateLimitRequest } from "@/lib/request-security";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  let orderId: number | undefined;
  try {
    requirePortposSameOrigin(request);
    const body = await readPortposBody(request); const order = await authorizePortposOrder(body); orderId = order.id;
    const limit = await rateLimitRequest(request, { scope: "portpos-init", identifier: `order:${order.id}`, limit: 10, windowMs: 600000 });
    if (!limit.allowed) throw new PortposError("Too many PortPos payment attempts. Please try again later.", 429);
    return attachPortposPending(NextResponse.json(await initializePortposOrder(order.id, body.gatewayId)), order.id);
  } catch (error) {
    const response = portposErrorResponse(error);
    return orderId ? attachPortposPending(response, orderId) : response;
  }
}
