import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { SHIPMENT_STATUS_TRANSITIONS } from "../lib/shipment-status-transitions.ts";

const source = fs.readFileSync(new URL("../app/api/shipments/[id]/route.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

// Exercise the actual PATCH route with an isolated transaction and no live data.
async function updateShipment(existing, body) {
  let written;
  const record = { id: 7, orderId: 1, warehouseId: 1, order: {}, ...existing };
  const tx = {
    shipment: {
      update: async ({ data }) => { written = data; return { ...record, ...data }; },
      findUnique: async () => ({ ...record, ...written }),
    },
    order: { findUnique: async () => ({ userId: null }) },
  };
  const noop = async () => {};
  const sandbox = {
    exports: {}, console, Date,
    require(name) {
      if (name === "next/server") return { NextResponse: { json: (data, init) => ({ data, status: init?.status ?? 200 }) } };
      if (name === "next-auth/next") return { getServerSession: async () => ({ user: { id: "admin" } }) };
      if (name === "@/lib/rbac") return { getAccessContext: async () => ({ userId: "admin", has: () => true, hasGlobal: () => true }) };
      if (name === "@/lib/prisma") return { prisma: { shipment: { findUnique: async () => record }, $transaction: fn => fn(tx) } };
      if (name === "@/lib/shipment-status-transitions") return { SHIPMENT_STATUS_TRANSITIONS };
      if (name === "@/generated/prisma") return { OrderStatus: { DELIVERED: "DELIVERED" } };
      if (name === "@/lib/order-inventory-lifecycle") return { transitionOrderStatusWithInventory: async () => ({ changed: false }) };
      return new Proxy({}, { get: () => noop });
    },
  };
  vm.runInNewContext(compiled, sandbox);
  const response = await sandbox.exports.PATCH({ json: async () => body }, { params: Promise.resolve({ id: "7" }) });
  assert.equal(response.status, 200);
  return written;
}

test("delivered status stamps server time even when the client sends null", async () => {
  const start = Date.now();
  const data = await updateShipment({ status: "OUT_FOR_DELIVERY", deliveredAt: null }, { status: "DELIVERED", deliveredAt: null });
  assert.ok(data.deliveredAt instanceof Date);
  assert.ok(data.deliveredAt.getTime() >= start && data.deliveredAt.getTime() <= Date.now());
});

test("later delivery edits preserve the original timestamp", async () => {
  const deliveredAt = new Date("2026-11-28T18:45:27Z");
  for (const body of [{ status: "DELIVERED" }, { trackingNumber: "UPDATED", deliveredAt: null }]) {
    const data = await updateShipment({ status: "DELIVERED", deliveredAt }, body);
    assert.equal(data.deliveredAt.getTime(), deliveredAt.getTime());
  }
});

test("non-delivered shipments do not get a delivery timestamp", async () => {
  const data = await updateShipment({ status: "OUT_FOR_DELIVERY", deliveredAt: null }, { trackingNumber: "UPDATED" });
  assert.equal("deliveredAt" in data, false);
});
