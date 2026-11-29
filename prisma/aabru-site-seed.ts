import { createPrismaAdapter } from "../lib/prisma-adapter.mjs";
/**
 * Aabru site seed: homepage banners and store identity (site settings).
 *
 * The product catalog lives in prisma/aabru-seed.ts.
 * Banner data comes from lib/aabru-default-banners.ts, which is also the
 * storefront fallback when the database has no live banner for a slot.
 * Desktop and mobile images are served from public/aabru/banners.
 *
 * Idempotent: known legacy image URLs are repaired to static paths;
 * other existing banner content (matched by type + title) is preserved.
 * Only template/empty site-identity fields are replaced.
 *
 *   npm run seed:aabru-site            # print what would be seeded (no DB writes)
 *   npm run seed:aabru-site -- --apply # write to DATABASE_URL
 */
import { loadEnvConfig } from "@next/env";
import path from "node:path";
import type { PrismaClient } from "../generated/prisma";
import { AABRU_DEFAULT_BANNERS } from "../lib/aabru-default-banners";

const ROOT = process.cwd();

// Earlier seeds pointed at /api/upload/banners/*, which on Vercel resolves to
// Blob storage where these files never existed. Map them to the static copies.
const LEGACY_BANNER_IMAGES: Record<string, string> = {
  "1795954690445-628831e9-Mauve-Kurta-in-a-Warm-Archway.png": "hero-men-mobile.png",
  "1795954979360-0d67547b-ChatGPT-Image-Nov-29-2026-06_21_59-PM-5.png": "hero-women-mobile.png",
  "1795954970027-699ef7e3-ChatGPT-Image-Nov-29-2026-06_22_00-PM-6.png": "hero-kids-mobile.png",
  "1795955115275-57ce0169-ChatGPT-Image-Nov-28-2026-05_14_26-PM-4.png": "sale-mobile.png",
  "1795955021309-b3ae4894-ChatGPT-Image-Nov-29-2026-06_21_57-PM-3.png": "winter-mobile.png",
  "1795864729007-7e74a544-ChatGPT-Image-Nov-28-2026-05_14_22-PM-1.png": "hero-men.png",
  "1795864735206-b658b308-ChatGPT-Image-Nov-28-2026-05_14_22-PM-1.png": "hero-men-mobile.png",
  "1795864757700-c830bcf1-ChatGPT-Image-Nov-28-2026-05_14_23-PM-2.png": "hero-women.png",
  "1795864763257-4a2cfd92-ChatGPT-Image-Nov-28-2026-05_14_23-PM-2.png": "hero-women-mobile.png",
  "1795864746630-6d0b005f-ChatGPT-Image-Nov-28-2026-05_14_24-PM-3.png": "hero-kids.png",
  "1795866125178-12ddcf36-ChatGPT-Image-Nov-28-2026-05_22_57-PM.png": "sale.png",
  "1795866146586-240416bc-ChatGPT-Image-Nov-28-2026-05_14_28-PM-6.png": "sale-mobile.png",
  "1795866061541-5b7e3902-ChatGPT-Image-Nov-28-2026-05_14_26-PM-4.png": "winter.png",
  "1795866092481-e9fb9d35-ChatGPT-Image-Nov-28-2026-05_14_26-PM-4.png": "winter-mobile.png",
  "1795866262722-15d9883a-Lavender-Luxury-Modest-Fashion-Gift-Set.png": "promotion.png",
  "1795866301540-0348073d-Lavender-Luxury-Modest-Fashion-Gift-Set-2.png": "promotion-mobile.png",
};
const legacyToStatic = (url: string | null) => {
  const file = url?.match(/^\/api\/upload\/banners\/(.+)$/)?.[1];
  return file && LEGACY_BANNER_IMAGES[file]
    ? `/aabru/banners/${LEGACY_BANNER_IMAGES[file]}`
    : null;
};

async function repairLegacyBannerImages(db: PrismaClient) {
  const rows = await db.banner.findMany({
    where: {
      OR: [
        { image: { startsWith: "/api/upload/banners/" } },
        { mobileImage: { startsWith: "/api/upload/banners/" } },
      ],
    },
    select: { id: true, image: true, mobileImage: true },
  });
  let repaired = 0;
  for (const row of rows) {
    const image = legacyToStatic(row.image);
    const mobileImage = legacyToStatic(row.mobileImage);
    if (!image && !mobileImage) continue; // admin-uploaded file: leave it
    await db.banner.update({
      where: { id: row.id },
      data: {
        ...(image ? { image } : {}),
        ...(mobileImage ? { mobileImage } : {}),
      },
    });
    repaired++;
  }
  return repaired;
}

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
        banners: AABRU_DEFAULT_BANNERS.map((banner) => ({
          ...banner,
          isActive: true,
          startDate: null,
          endDate: null,
        })),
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
  const db = new PrismaClient({ adapter: createPrismaAdapter() });
  try {
    const bannerImagesRepaired = await repairLegacyBannerImages(db);
    const bannersCreated = await seedBanners(db);
    const siteSettings = await seedSiteIdentity(db);
    console.log(
      JSON.stringify(
        { bannerImagesRepaired, bannersCreated, siteSettings },
        null,
        2,
      ),
    );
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
