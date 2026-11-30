import { Prisma, type CartItem } from "../generated/prisma";
import { isDatabaseInteger, type CartQuantityWriteMode } from "./cart-quantity";

export async function writeStandardCartItem(
  db: Pick<Prisma.TransactionClient, "$queryRaw">,
  input: { userId: string; productId: number; variantId: number; quantity: number; mode: CartQuantityWriteMode; maxQuantity: number },
) {
  const { userId, productId, variantId, quantity, mode, maxQuantity } = input;
  if (!isDatabaseInteger(productId) || !isDatabaseInteger(variantId) || !isDatabaseInteger(quantity) ||
      !isDatabaseInteger(maxQuantity, 0) || quantity > maxQuantity) {
    throw new Error("Requested quantity exceeds available stock or is invalid");
  }
  // The unique index serializes competing adds. Validate the resulting quantity
  // in the same statement, including the create-versus-create race.
  const nextQuantity = mode === "set" ? Prisma.sql`${quantity}::integer`
    : Prisma.sql`"CartItem"."quantity"::bigint + ${quantity}::bigint`;
  const rows = await db.$queryRaw<CartItem[]>(Prisma.sql`
    INSERT INTO "CartItem" ("userId", "productId", "variantId", "lineKey", "quantity", "createdAt", "updatedAt")
    VALUES (${userId}, ${productId}, ${variantId}, 'standard', ${quantity}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT ("userId", "productId", "variantId", "lineKey") DO UPDATE
    SET "quantity" = (${nextQuantity})::integer, "lastReminderAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP
    WHERE (${nextQuantity}) <= ${maxQuantity}
    RETURNING *
  `);
  if (!rows[0]) throw new Error("Requested quantity exceeds available stock");
  return rows[0];
}
