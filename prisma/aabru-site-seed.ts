/**
 * Aabru site seed: homepage banners and store identity (site settings).
 *
 * The product catalog lives in prisma/aabru-seed.ts.
 * Banner data comes from lib/aabru-default-banners.ts, which is also the
 * storefront fallback when the database has no live banner for a slot.
 *
 * Idempotent: existing banners (matched by type + title) are never
 * overwritten, and only template/empty site-identity fields are replaced.
 *
 *   npm run seed:aabru-site            # print what would be seeded (no DB writes)
 *   npm run seed:aabru-site -- --apply # write to DATABASE_URL
 */
import { loadEnvConfig } from "@next/env";
import path from "node:path";
import type { PrismaClient } from "../generated/prisma";
import { AABRU_DEFAULT_BANNERS } from "../lib/aabru-default-banners";

const ROOT = process.cwd();

async function seedBanners(db: PrismaClient) {
  let created = 0;
  for (const banner of AABRU_DEFAULT_BANNERS) {
    const existing = await db.banner.findFirst({
      where: { type: banner.type, title: banner.title },
      select: { id: true },
    });
    if (existing) continue; // never overwrite banners edited in admin
    await db.banner.create({
      data: {
        ...banner,
        mobileImage: banner.mobileImage ?? banner.image,
        isActive: true,
      },
    });
    created++;
  }
  return created;
}

async function seedSiteIdentity(db: PrismaClient) {
  const identity = {
    siteTitle: "Aabru",
    storeName: "Aabru",
    storeTagline: "Modern Islamic fashion",
    defaultSeoTitle:
      "Aabru | Modern Islamic Fashion — Panjabi, Abaya, Three Piece & More",
    defaultSeoDescription:
      "Shop modest, modern fashion at Aabru: panjabi, jubba, thobe, kurti, three piece, borka, abaya and kidswear with nationwide delivery across Bangladesh.",
    defaultSeoKeywords: [
      "aabru",
      "islamic fashion",
      "panjabi",
      "abaya",
      "borka",
      "three piece",
      "kurti",
      "modest fashion bangladesh",
    ],
    logo: "/aabru/logo.png",
    favicon: "/aabru/logo.png",
    storeType: "FASHION",
    currency: "BDT",
    locale: "en-BD",
    timezone: "Asia/Dhaka",
    footerDescription:
      "Modern Islamic fashion crafted with modesty, comfort and grace.",
  };
  const settings = await db.sitesettings.findFirst({ orderBy: { id: "asc" } });
  if (!settings) {
    await db.sitesettings.create({ data: identity });
    return "created";
  }
  // Only replace template/empty identity; keep anything an admin customised.
  const isTemplate = (value: string | null) =>
    !value || /centro|boed|e-commerce/i.test(value);
  const data = Object.fromEntries(
    Object.entries(identity).filter(([key]) => {
      const current = (settings as Record<string, unknown>)[key];
      if (Array.isArray(current)) return current.length === 0;
      return typeof current !== "string" || isTemplate(current);
    }),
  );
  if (Object.keys(data).length)
    await db.sitesettings.update({ where: { id: settings.id }, data });
  return `updated ${Object.keys(data).length} fields`;
}

export async function seedAabruSite(options: { apply?: boolean } = {}) {
  console.log(
    JSON.stringify(
      {
        banners: AABRU_DEFAULT_BANNERS.map(
          (banner) => `${banner.type}#${banner.position} ${banner.title}`,
        ),
      },
      null,
      2,
    ),
  );
  if (!options.apply) {
    console.log(
      "Validation only. Re-run with --apply to write to the database.",
    );
    return;
  }

  loadEnvConfig(ROOT);
  if (!process.env.DATABASE_URL?.trim())
    throw new Error("DATABASE_URL is required to apply the Aabru site seed.");
  const { PrismaClient } = await import("../generated/prisma/index.js");
  const db = new PrismaClient();
  try {
    const bannersCreated = await seedBanners(db);
    const siteSettings = await seedSiteIdentity(db);
    console.log(JSON.stringify({ bannersCreated, siteSettings }, null, 2));
  } finally {
    await db.$disconnect();
  }
}

// Allow `tsx prisma/aabru-site-seed.ts [--apply]`.
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(ROOT, "prisma", "aabru-site-seed.ts")
) {
  seedAabruSite({ apply: process.argv.includes("--apply") }).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
