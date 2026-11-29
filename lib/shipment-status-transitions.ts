export type ShipmentStatusValue =
  | "PENDING"
  | "ASSIGNED"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "FAILED"
  | "RETURNED"
  | "CANCELLED";

export const SHIPMENT_STATUS_TRANSITIONS: Record<
  ShipmentStatusValue,
  readonly ShipmentStatusValue[]
> = {
  PENDING: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_TRANSIT", "OUT_FOR_DELIVERY", "FAILED", "CANCELLED"],
  IN_TRANSIT: [
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "FAILED",
    "RETURNED",
    "CANCELLED",
  ],
  OUT_FOR_DELIVERY: ["DELIVERED", "FAILED", "RETURNED", "CANCELLED"],
  DELIVERED: ["RETURNED"],
  FAILED: ["ASSIGNED", "CANCELLED"],
  RETURNED: [],
  CANCELLED: [],
};

export function canTransitionShipmentStatus(
  current: ShipmentStatusValue,
  next: ShipmentStatusValue,
) {
  return (
    current === next ||
    (SHIPMENT_STATUS_TRANSITIONS[current] ?? []).includes(next)
  );
}
