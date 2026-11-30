import { NextRequest, NextResponse } from "next/server";
import { portposPublicOrigin, reconcilePortposPayment, verifyPortposReturn } from "@/lib/portpos";
import { clearPortposPending } from "@/lib/portpos-http";
import { attachPaymentResult } from "@/lib/payment-result";
import { rateLimitRequest } from "@/lib/request-security";
import { revalidateStorefrontCatalog } from "@/lib/storefront-catalog-cache";
export const runtime = "nodejs";
async function handleReturn(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("r") || "";
  try {
    const limit = await rateLimitRequest(request, { scope: "portpos-return", limit: 30, windowMs: 60000 });
    if (!limit.allowed) return NextResponse.json({ error: "Too many return requests" }, { status: 429 });
    if (!verifyPortposReturn(reference, request.nextUrl.searchParams.get("s") || "")) return NextResponse.json({ error: "Invalid payment return state" }, { status: 400 });
  } catch { return NextResponse.json({ error: "Payment return is unavailable" }, { status: 503 }); }
  let success = false;
  try { success = (await reconcilePortposPayment(reference, request)).status === "success"; revalidateStorefrontCatalog(); }
  catch { /* A network/validation failure keeps the durable attempt pending. */ }
  let origin: string;
  try { origin = portposPublicOrigin(); } catch { return NextResponse.json({ error: "Payment result origin is unavailable" }, { status: 503 }); }
  const response = NextResponse.redirect(new URL("/ecommerce/payment-result", origin), 303);
  if (success) clearPortposPending(response);
  return attachPaymentResult(response, reference, "PORTPOS");
}
export const GET = handleReturn;
export const POST = handleReturn;
