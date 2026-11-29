import test from "node:test";
import assert from "node:assert/strict";
import { createPrismaAdapter } from "../lib/prisma-adapter.mjs";

test("Prisma 7 preserves the selected PostgreSQL schema and pool limit", () => {
  const adapter = createPrismaAdapter("postgresql://unused:unused@localhost/test?schema=warehouse&connection_limit=2");
  assert.equal(adapter.options.schema, "warehouse");
  assert.equal(adapter.config.max, 2);
  assert.equal(adapter.config.connectionTimeoutMillis, 5000);
});

test("the default schema remains public", () => {
  const adapter = createPrismaAdapter("postgresql://unused:unused@localhost/test");
  assert.equal(adapter.options.schema, "public");
});

test("invalid connection settings fail before connecting", () => {
  assert.throws(() => createPrismaAdapter(""), /DATABASE_URL is required/);
  assert.throws(() => createPrismaAdapter("https://localhost/test"), /PostgreSQL/);
  assert.throws(() => createPrismaAdapter("postgresql://localhost/test?connection_limit=0"), /positive integer/);
});
