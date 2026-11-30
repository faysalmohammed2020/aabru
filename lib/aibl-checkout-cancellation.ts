import type { Prisma } from "../generated/prisma";

type CancellationTransaction = Pick<Prisma.TransactionClient, "$queryRawUnsafe" | "order" | "payment">;

// Closing checkout must not void a bank attempt that can still be paid.
// Such attempts retain their order and reservations for later reconciliation.
export async function cancelAiblCheckout(
  tx: CancellationTransaction,
  orderId: number,
  cancelOrder: () => Promise<void>,
): Promise<"cancelled" | "detached" | "paid" | "closed"> {
  await tx.$queryRawUnsafe('SELECT "id" FROM "Order" WHERE "id" = $1 FOR UPDATE', orderId);
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.paymentStatus === "PAID") return "paid";
  if (order.paymentStatus !== "UNPAID" || !["PENDING", "CONFIRMED"].includes(order.status)) return "closed";
  const active = await tx.payment.count({ where: {
    orderId, provider: "AIBL_WALLET", status: { in: ["INITIATED", "AUTHORIZED", "CAPTURED"] },
  } });
  if (active) return "detached";
  await cancelOrder();
  return "cancelled";
}
