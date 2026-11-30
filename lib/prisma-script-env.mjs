import * as nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv.default ?? nextEnv;

// Prisma 7 no longer loads env files when a standalone client is imported.
if (process.env.VERCEL === "1" && !process.env.DATABASE_URL?.trim()) {
  throw new Error("Configure DATABASE_URL before running Prisma scripts on Vercel.");
}
loadEnvConfig(process.cwd());
