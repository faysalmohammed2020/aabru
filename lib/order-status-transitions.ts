export type OrderStatusValue =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "FAILED"
  | "RETURNED"
  | "REFUNDED"
  | "CANCELLED";

// Shared by the order API and admin controls so the available actions agree.
export const ORDER_STATUS_TRANSITIONS: Record<
  OrderStatusValue,
  readonly OrderStatusValue[]
> = {
  PENDING: ["CONFIRMED", "PROCESSING", "SHIPPED", "FAILED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "SHIPPED", "FAILED", "CANCELLED"],
  PROCESSING: ["SHIPPED", "DELIVERED", "FAILED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "FAILED"],
  DELIVERED: ["RETURNED", "REFUNDED"],
  FAILED: [],
  RETURNED: [],
  CANCELLED: [],
  REFUNDED: [],
};

export function canTransitionOrderStatus(
  current: OrderStatusValue,
  next: OrderStatusValue,
) {
  return (
    current === next || (ORDER_STATUS_TRANSITIONS[current] ?? []).includes(next)
  );
}
