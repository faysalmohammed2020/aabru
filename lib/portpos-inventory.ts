import type { Prisma } from "../generated/prisma";
import { PortposError } from "./portpos-core";

type ReservedOrder = { id: number; orderItems: Array<{ productId: number; variantId: number | null; quantity: number;
  product: { type: string; bundleFulfillmentMode: string | null };
  bundleComponents: Array<{ variantId: number | null; quantityPerBundle: number; product: { type: string } }> }> };
export async function assertPortposReservations(tx: Prisma.TransactionClient, order: ReservedOrder) {
  const expectedVariants = new Map<number, number>(); const expectedBundles = new Map<number, number>();
  const add = (map: Map<number, number>, id: number, quantity: number) => map.set(id, (map.get(id) ?? 0) + quantity);
  for (const item of order.orderItems) {
    if (item.product.type === "PHYSICAL") {
      if (!item.variantId) throw new PortposError("Order inventory requires review", 409);
      add(expectedVariants, item.variantId, item.quantity);
    }
    if (item.product.type !== "BUNDLE") continue;
    if (item.product.bundleFulfillmentMode === "PREASSEMBLED") add(expectedBundles, item.productId, item.quantity);
    else for (const component of item.bundleComponents) if (component.product.type === "PHYSICAL" && component.variantId !== null) {
      add(expectedVariants, component.variantId, component.quantityPerBundle * item.quantity);
    }
  }
  const variants = await tx.inventoryReservation.findMany({ where: { orderId: order.id }, orderBy: { id: "asc" },
    select: { id: true, stockLevelId: true, quantity: true, stockLevel: { select: { productVariantId: true } } } });
  const bundles = await tx.bundleStockReservation.findMany({ where: { orderId: order.id }, orderBy: { id: "asc" },
    select: { id: true, bundleStockLevelId: true, quantity: true, bundleStockLevel: { select: { productId: true } } } });
  const actualVariants = new Map<number, number>(); const actualBundles = new Map<number, number>();
  for (const hold of variants) add(actualVariants, hold.stockLevel.productVariantId, hold.quantity);
  for (const hold of bundles) add(actualBundles, hold.bundleStockLevel.productId, hold.quantity);
  const matches = (expected: Map<number, number>, actual: Map<number, number>) => expected.size === actual.size && [...expected].every(([id, qty]) => actual.get(id) === qty);
  if (!matches(expectedVariants, actualVariants) || !matches(expectedBundles, actualBundles)) throw new PortposError("Order inventory reservations changed. Contact support before paying.", 409);
  return { variants: variants.map(v => [v.id, v.stockLevelId, v.quantity]), bundles: bundles.map(b => [b.id, b.bundleStockLevelId, b.quantity]) };
}
