export type CartQuantityWriteMode = "increment" | "set";

export function isDatabaseInteger(value: number, minimum = 1): boolean {
  return Number.isSafeInteger(value) && value >= minimum && value <= 2_147_483_647;
}

export function normalizeCartQuantityWriteMode(
  value: unknown,
): CartQuantityWriteMode {
  return value === "set" ? "set" : "increment";
}

export function resolveCartQuantity(
  existingQuantity: number,
  requestedQuantity: number,
  mode: CartQuantityWriteMode,
) {
  return mode === "set"
    ? requestedQuantity
    : existingQuantity + requestedQuantity;
}
