import { canTransitionShipmentStatus } from "../lib/shipment-status-transitions.ts";
import { canTransitionOrderStatus, ORDER_STATUS_TRANSITIONS } from "../lib/order-status-transitions.ts";
﻿import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as jsxRuntime from "react/jsx-runtime";

const source = fs.readFileSync(new URL("../app/admin/operations/orders/page.tsx", import.meta.url), "utf8");
const ast = ts.createSourceFile("orders.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const stateNames = [], callbackNames = [];
function visit(node) {
  if (ts.isVariableDeclaration(node) && node.initializer && ts.isCallExpression(node.initializer)) {
    const name = node.initializer.expression.getText(ast);
    if (name === "useState") stateNames.push(node.name.elements[0].name.getText(ast));
    if (name === "useCallback") callbackNames.push(node.name.getText(ast));
  }
  ts.forEachChild(node, visit);
}
visit(ast);
const compiled = ts.transpileModule(source + "\nexport { OrderManagement };", {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
}).outputText;
const baseOrder = {
  id: 1, name: "Fixture customer", email: "fixture@example.com", phone_number: "01000000000",
  country: "Bangladesh", district: "Dhaka", area: "Dhaka", address_details: "Fixture address",
  payment_method: "COD", order_date: "2026-11-29", createdAt: "2026-11-29",
  total: 100, shipping_cost: 10, grand_total: 110, currency: "BDT",
  status: "PENDING", paymentStatus: "UNPAID", orderItems: [], refunds: [],
};

// Execute the actual page callbacks against isolated hook state and mocked HTTP.
// No admin account, real order, courier, or inventory is mutated by these tests.
function fixture(overrides = {}) {
  let stateIndex = 0, callbackIndex = 0;
  const state = { orders: [baseOrder], loading: false, detailOpen: true, detailLoading: false,
    selectedOrderId: 1, orderDetail: baseOrder, detailTab: "order", ...overrides };
  const callbacks = {}, requests = [], copied = [];
  const components = new Map();
  const component = name => {
    if (!components.has(name)) {
      const fn = () => null;
      Object.defineProperty(fn, "name", { value: name });
      components.set(name, fn);
    }
    return components.get(name);
  };
  const hooks = {
    useState(initial) {
      const key = stateNames[stateIndex++];
      if (!(key in state)) state[key] = typeof initial === "function" ? initial() : initial;
      return [state[key], value => { state[key] = typeof value === "function" ? value(state[key]) : value; }];
    },
    useMemo: fn => fn(), useEffect() {},
    useCallback(fn) { callbacks[callbackNames[callbackIndex++]] = fn; return fn; },
  };
  const sandbox = {
    exports: {}, console, URLSearchParams, AbortController, Intl, Date, setTimeout, clearTimeout,
    navigator: { clipboard: { writeText: async value => { copied.push(value); } } },
    fetch: async (url, init = {}) => {
      requests.push({ url, method: init.method || "GET", body: init.body && JSON.parse(init.body) });
      const payload = url.startsWith("/api/shipments/")
        ? { ...state.shipment, trackingNumber: state.editTrackingNumber, status: state.editShipmentStatus }
        : { ...baseOrder, status: "CONFIRMED" };
      return { ok: true, json: async () => payload };
    },
    require(name) {
      if (name === "@/lib/order-status-transitions") return { canTransitionOrderStatus, ORDER_STATUS_TRANSITIONS };
      if (name === "@/lib/shipment-status-transitions") return { canTransitionShipmentStatus };
      if (name === "react") return hooks;
      if (name === "react/jsx-runtime") return jsxRuntime;
      if (name === "next/navigation") return { useSearchParams: () => new URLSearchParams() };
      if (name === "next-intl") return { useTranslations: () => key => key };
      return new Proxy({}, { get: (_, key) => component(String(key)) });
    },
  };
  vm.runInNewContext(compiled, sandbox);
  const tree = sandbox.exports.OrderManagement();
  return { state, callbacks, requests, tree, copied, rerender: () => { stateIndex = 0; callbackIndex = 0; return sandbox.exports.OrderManagement(); } };
}

function find(tree, predicate) {
  if (!tree || typeof tree !== "object") return null;
  if (predicate(tree)) return tree;
  const children = tree.props?.children;
  for (const child of Array.isArray(children) ? children.flat(Infinity) : [children]) {
    const match = find(child, predicate);
    if (match) return match;
  }
  return null;
}

test("order details use a right-hand sheet and contextual save action", () => {
  const f = fixture({ editOrderStatus: "CONFIRMED" });
  const panel = find(f.tree, node => node.type?.name === "SheetContent");
  assert.equal(panel.props.side, "right");
  assert.ok(find(f.tree, node => node.type === "button" && node.props.children === "detail.drawer.saveOrder"));
});

test("saving order and payment sends no shipment mutation", async () => {
  const f = fixture({ editOrderStatus: "CONFIRMED" });
  await f.callbacks.handleSaveDetails();
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0].url, "/api/orders/1");
  assert.equal(f.requests[0].method, "PATCH");
  assert.equal(f.requests[0].body.status, "CONFIRMED");
  assert.equal(f.state.successOpen, true);
});

test("saving delivery uses the shipment API and refreshes the committed order", async () => {
  const f = fixture({ detailTab: "delivery", shipment: { id: 7, courierId: 2, warehouseId: 1, courier: "Fixture", status: "PENDING" },
    editCourierId: "2", editWarehouseId: "1", editCourier: "Fixture", editTrackingNumber: "TRACK-1" });
  await f.callbacks.handleSaveDetails();
  assert.deepEqual(f.requests.map(r => `${r.method} ${r.url}`), ["PATCH /api/shipments/7", "GET /api/orders/1"]);
  assert.equal(f.state.successOpen, true);
  assert.equal("deliveredAt" in f.requests[0].body, false);
});

test("delivery date is read only and previews the date for delivered status", () => {
  const f = fixture({ detailTab: "delivery", shipment: { id: 7, status: "OUT_FOR_DELIVERY" }, editShipmentStatus: "DELIVERED" });
  const field = find(f.tree, node => node.type === "input" && node.props["aria-label"] === "detail.deliveredDate");
  assert.equal(field.props.readOnly, true);
  assert.equal(field.props.value, new Date().toLocaleDateString("en-CA"));
  const saved = fixture({ editDeliveredDate: "2026-11-28", editShipmentStatus: "DELIVERED" });
  assert.equal(find(saved.tree, node => node.type === "input" && node.props["aria-label"] === "detail.deliveredDate").props.value, "2026-11-28");
});

test("invalid warehouse stock is rejected before any request", async () => {
  const f = fixture({ detailTab: "delivery", editCourierId: "2", editWarehouseId: "9",
    warehouseStock: { requiresStock: true, warehouses: [{ warehouseId: 9, canFulfill: false }] } });
  await f.callbacks.handleSaveDetails();
  assert.equal(f.requests.length, 0);
  assert.equal(f.state.errorOpen, true);
});

test("empty delivery and repeated submissions do not issue writes", async () => {
  const empty = fixture({ detailTab: "delivery" });
  await empty.callbacks.handleSaveDetails();
  assert.equal(empty.requests.length, 0);
  const busy = fixture({ saving: true });
  await busy.callbacks.handleSaveDetails();
  assert.equal(busy.requests.length, 0);
});


test("confirmed orders cannot select delivered or move back to pending", () => {
  const f = fixture({ orderDetail: { ...baseOrder, status: "CONFIRMED" }, editOrderStatus: "CONFIRMED" });
  const options = Object.fromEntries(Object.keys(ORDER_STATUS_TRANSITIONS).map(status => [status, find(f.tree, node => node.props?.["data-order-status"] === status).props.disabled]));
  assert.equal(options.CONFIRMED, false);
  assert.equal(options.PROCESSING, false);
  assert.equal(options.SHIPPED, false);
  assert.equal(options.CANCELLED, false);
  assert.equal(options.DELIVERED, true);
  assert.equal(options.PENDING, true);
  assert.equal(options.RETURNED, true);
  assert.equal(options.REFUNDED, true);
});

test("delivered and terminal orders expose only their valid actions", () => {
  assert.equal(canTransitionOrderStatus("DELIVERED", "RETURNED"), true);
  assert.equal(canTransitionOrderStatus("DELIVERED", "REFUNDED"), true);
  assert.equal(canTransitionOrderStatus("DELIVERED", "PROCESSING"), false);
  for (const status of ["FAILED", "RETURNED", "REFUNDED", "CANCELLED"]) {
    const f = fixture({ orderDetail: { ...baseOrder, status }, editOrderStatus: status });
    const enabled = Object.keys(ORDER_STATUS_TRANSITIONS).filter(status => !find(f.tree, node => node.props?.["data-order-status"] === status).props.disabled);
    assert.deepEqual(Array.from(enabled), [status]);
  }
});


test("status cards show locks, prevent invalid selection and preview an available selection", () => {
  const f = fixture({ orderDetail: { ...baseOrder, status: "CONFIRMED" }, editOrderStatus: "CONFIRMED" });
  const locked = find(f.tree, node => node.props?.["data-order-status"] === "DELIVERED");
  assert.equal(locked.props.disabled, true);
  locked.props.onClick();
  assert.equal(f.state.editOrderStatus, "CONFIRMED");
  const available = find(f.tree, node => node.props?.["data-order-status"] === "PROCESSING");
  available.props.onClick();
  assert.equal(f.state.editOrderStatus, "PROCESSING");
  const next = f.rerender();
  assert.equal(find(next, node => node.props?.["data-order-status"] === "PROCESSING").props["aria-pressed"], true);
  assert.ok(find(next, node => node.type === "span" && node.props.children === "detail.statusFlow.pendingSave"));
});


test("delivery progress locks invalid transitions and selects a valid next step", () => {
  const f = fixture({ detailTab: "delivery", shipment: { id: 7, status: "PENDING", deliveryAssignments: [] } });
  const locked = find(f.tree, node => node.props?.["data-shipment-status"] === "DELIVERED");
  assert.equal(locked.props.disabled, true);
  locked.props.onClick();
  assert.equal(f.state.editShipmentStatus, "PENDING");
  const next = find(f.tree, node => node.props?.["data-shipment-status"] === "ASSIGNED");
  assert.equal(next.props.disabled, false);
  next.props.onClick();
  assert.equal(f.state.editShipmentStatus, "ASSIGNED");
});

test("a new shipment cannot skip creation by selecting a later delivery step", () => {
  const f = fixture({ detailTab: "delivery" });
  for (const status of ["PENDING", "ASSIGNED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED", "RETURNED", "CANCELLED"]) {
    assert.equal(find(f.tree, node => node.props?.["data-shipment-status"] === status).props.disabled, true);
  }
});

test("confirmation keeps PIN, proof photo and copyable customer link", async () => {
  const url = "https://example.com/confirm/fixture";
  const photo = "https://example.com/proof.jpg";
  const f = fixture({ detailTab: "delivery", shipment: { id: 7, status: "OUT_FOR_DELIVERY", deliveryAssignments: [], deliveryConfirmationPin: "123456", deliveryConfirmationUrl: url, deliveryProof: { confirmedAt: "2026-11-29", photoUrl: photo } } });
  assert.ok(find(f.tree, node => node.type === "p" && node.props.children === "123456"));
  assert.ok(find(f.tree, node => node.type === "a" && node.props.href === photo));
  const copy = find(f.tree, node => node.type === "button" && Array.isArray(node.props.children) && node.props.children.includes("detail.deliveryDesign.copyLink"));
  await copy.props.onClick();
  assert.deepEqual(f.copied, [url]);
  assert.equal(f.state.successMessage, "detail.deliveryDesign.copied");
});
