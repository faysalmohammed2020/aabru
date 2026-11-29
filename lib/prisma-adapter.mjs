import { PrismaPg } from "@prisma/adapter-pg";

/** Shared by the application and standalone Node/tsx maintenance scripts. */
export function createPrismaAdapter(connectionString = process.env.DATABASE_URL) {
  if (!connectionString?.trim()) {
    throw new Error("DATABASE_URL is required to initialize Prisma.");
  }
  const url = new URL(connectionString);
  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Error("Prisma requires a PostgreSQL DATABASE_URL.");
  }
  const schema = url.searchParams.get("schema") || "public";
  const limit = url.searchParams.get("connection_limit");
  const max = limit === null ? undefined : Number(limit);
  if (max !== undefined && (!Number.isInteger(max) || max < 1)) {
    throw new Error("DATABASE_URL connection_limit must be a positive integer.");
  }
  return new PrismaPg(
    { connectionString, connectionTimeoutMillis: 5_000, ...(max === undefined ? {} : { max }) },
    { schema },
  );
}
