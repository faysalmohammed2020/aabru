import { seedAdmin } from "./admin-seed";
import { seedAabruSite } from "./aabru-site-seed";
// Product catalog seed is temporarily off; run it on demand with
// `npm run seed:aabru -- --apply`.
// import { seedAabru } from "./aabru-seed";

// Seed the requested admins and the site content (banners, store identity).
async function main() {
  await seedAdmin({ ifMissing: process.argv.includes("--if-missing") });
  // await seedAabru({ apply: true });
  await seedAabruSite({ apply: true });
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
