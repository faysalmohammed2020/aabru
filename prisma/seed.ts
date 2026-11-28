import { seedAdmin } from "./admin-seed";
import { seedAabru } from "./aabru-seed";

// Seed the requested admins and the Aabru catalog (products, reviews, banners).
async function main() {
  await seedAdmin({ ifMissing: process.argv.includes("--if-missing") });
  await seedAabru({ apply: true });
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
