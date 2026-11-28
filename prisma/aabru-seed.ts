/**
 * Aabru catalog seed.
 *
 * Source: public/aabru/images.csv (+ the image files in public/aabru/images).
 * Builds the category tree, products (every storefront-relevant Product field),
 * size/colour variants with warehouse stock, filterable attributes, customer
 * reviews, homepage banners and store identity.
 *
 * Idempotent: products are keyed by SKU. Re-running refreshes product details
 * but never touches existing variants/stock (order history stays intact).
 * Seed reviews (from the seeded demo customers) are rebuilt on every run.
 *
 *   npm run seed:aabru            # validate + print a summary (no DB writes)
 *   npm run seed:aabru -- --apply # write to DATABASE_URL
 */
import { loadEnvConfig } from "@next/env";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { Prisma, PrismaClient } from "../generated/prisma";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "public", "aabru");
const PUBLIC_PREFIX = "/aabru/images";
const SKU_PREFIX = "AABRU-";
const SEED_EMAIL_DOMAIN = "seed.aabru.local";
const DAY = 86_400_000;

// ---------------------------------------------------------------------------
// Deterministic randomness so reruns produce the same catalog.
// ---------------------------------------------------------------------------
function hashString(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hashString(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(r: () => number, list: readonly T[]) =>
  list[Math.floor(r() * list.length)];
const between = (r: () => number, min: number, max: number) =>
  Math.floor(min + r() * (max - min + 1));
const price90 = (value: number) =>
  Math.max(90, Math.round(value / 100) * 100 - 10); // 1890, 2490…
const titleCase = (value: string) =>
  value.replace(/\b\w/g, (c) => c.toUpperCase());
const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------
function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  return body.map((cells) =>
    Object.fromEntries(
      header.map((key, i) => [key.replace(/^﻿/, ""), cells[i] ?? ""]),
    ),
  );
}

// ---------------------------------------------------------------------------
// Taxonomy
// ---------------------------------------------------------------------------
type Root = "men" | "women" | "boys" | "girls" | "baby" | "accessories";
const ROOTS: Array<{ slug: Root; name: string }> = [
  { slug: "men", name: "Men" },
  { slug: "women", name: "Women" },
  { slug: "boys", name: "Boys" },
  { slug: "girls", name: "Girls" },
  { slug: "baby", name: "Baby & Newborn" },
  { slug: "accessories", name: "Accessories" },
];

type Group = { name: string; match: RegExp; kind: Kind };
type Kind =
  | "ethnic"
  | "shirt"
  | "tee"
  | "bottom"
  | "outer"
  | "set"
  | "dress"
  | "wrap"
  | "accessory"
  | "baby";

// Order matters: the first matching group wins.
const GROUPS: Record<Root, Group[]> = {
  men: [
    {
      name: "Panjabi & Ethnic",
      match: /panjabi|sherwani|kabli|dhoti/,
      kind: "ethnic",
    },
    { name: "T-Shirts & Polos", match: /t-shirt|polo/, kind: "tee" },
    {
      name: "Winter & Outerwear",
      match:
        /jacket|bomb|windbreaker|husky|hoodie|sweatshirt|sweater(?! cap)|cardigan|blazer|shacket|vest/,
      kind: "outer",
    },
    { name: "Shirts", match: /shirt/, kind: "shirt" },
    { name: "Pants & Joggers", match: /pant|jogger|denim/, kind: "bottom" },
    { name: "Co-ord Sets", match: /two piece|set/, kind: "set" },
    {
      name: "Men's Accessories",
      match: /wallet|belt|cap|muffler/,
      kind: "accessory",
    },
  ],
  women: [
    { name: "Kurti & Tunic", match: /kurti|tunic|kaftan/, kind: "ethnic" },
    { name: "Three & Two Piece", match: /three piece|two piece/, kind: "set" },
    { name: "Gown & Dress", match: /gown|dress/, kind: "dress" },
    {
      name: "Shawl, Scarf & Dupatta",
      match: /shawl|scarf|dupatta|poncho/,
      kind: "wrap",
    },
    {
      name: "Winterwear",
      match:
        /jacket|trench|blazer|pullover|hoodie|sweatshirt|sweater|cardigan|windbreaker|shacket|bomb/,
      kind: "outer",
    },
    { name: "Bottoms", match: /bottom|pant|legging|skirt/, kind: "bottom" },
    { name: "Tops & Shirts", match: /top|shirt|shrug|tank/, kind: "tee" },
  ],
  boys: [
    { name: "Boys Panjabi & Kabli", match: /panjabi|kabli/, kind: "ethnic" },
    {
      name: "Boys Winterwear",
      match: /jacket|windbreaker|hoodie|bomb|vest|sweat/,
      kind: "outer",
    },
    { name: "Boys Shirts & Polos", match: /shirt|polo/, kind: "shirt" },
    { name: "Boys Shorts & Pants", match: /short|pant/, kind: "bottom" },
  ],
  girls: [
    { name: "Frock & Gown", match: /frock|gown|dress/, kind: "dress" },
    {
      name: "Girls Two & Three Piece",
      match: /two piece|three piece/,
      kind: "set",
    },
    { name: "Girls Winterwear", match: /jacket|shacket|husky/, kind: "outer" },
    { name: "Girls Tops & Tunic", match: /tunic|top|t-shirt/, kind: "tee" },
    { name: "Girls Leggings", match: /legging/, kind: "bottom" },
  ],
  baby: [
    { name: "Newborn", match: /newborn/, kind: "baby" },
    { name: "Baby (1–3 years)", match: /.*/, kind: "baby" },
  ],
  accessories: [
    { name: "Bags & Backpacks", match: /backpack|bag/, kind: "accessory" },
    { name: "Socks", match: /sock/, kind: "accessory" },
  ],
};
const FALLBACK_GROUP: Record<Root, Group> = {
  men: { name: "Shirts", match: /.*/, kind: "shirt" },
  women: { name: "Tops & Shirts", match: /.*/, kind: "tee" },
  boys: { name: "Boys Shirts & Polos", match: /.*/, kind: "shirt" },
  girls: { name: "Girls Tops & Tunic", match: /.*/, kind: "tee" },
  baby: { name: "Baby (1–3 years)", match: /.*/, kind: "baby" },
  accessories: { name: "Bags & Backpacks", match: /.*/, kind: "accessory" },
};

const AUDIENCE_LABEL: Record<Root, string> = {
  men: "Men's ",
  women: "Women's ",
  boys: "Boys ",
  girls: "Girls ",
  baby: "Baby ",
  accessories: "",
};

const COLOR_WORDS =
  /\b(black|white|blue|maroon|pink|navy|green|brown|olive|beige|red|grey|orange|yellow|mustard|purple)\b/gi;

function classify(rawName: string) {
  const name = rawName.trim();
  const lower = name.toLowerCase();
  const root: Root = /^(newborn|baby)\b/.test(lower)
    ? "baby"
    : /^(teen girls|girls)\b/.test(lower)
      ? "girls"
      : /^boys\b/.test(lower)
        ? "boys"
        : /^womens?\b/.test(lower)
          ? "women"
          : /^mens?\b/.test(lower)
            ? "men"
            : "accessories";
  const type =
    titleCase(
      lower
        .replace(
          /^(newborn (girls|boys) |newborn |baby (girls|boys) |teen girls |girls |boys |womens? |mens? )/,
          "",
        )
        .replace(COLOR_WORDS, "")
        .replace(/\bbombe\b/, "bomber")
        .replace(/\s+/g, " ")
        .trim(),
    ) || "Essential";
  const group =
    GROUPS[root].find((item) => item.match.test(lower)) ?? FALLBACK_GROUP[root];
  return { root, group, type: type.replace("T-shirt", "T-Shirt") };
}

const COLOR_NAMES: Record<string, string> = {
  aop: "All Over Print",
  sky: "Sky Blue",
  ash: "Ash Grey",
  multi: "Multicolor",
  multicolor: "Multicolor",
  color: "Multicolor",
  print: "Printed",
  check: "Check",
  stripe: "Stripe",
  winery: "Wine",
  night: "Night Blue",
};
function colorFromSlug(slug: string) {
  const last = slug.split("-").pop() ?? "";
  if (!last || /^\d+$/.test(last)) return "Assorted";
  return COLOR_NAMES[last] ?? titleCase(last);
}

// ---------------------------------------------------------------------------
// Merchandising rules per product kind
// ---------------------------------------------------------------------------
const PRICE_RANGE: Array<[RegExp, number, number]> = [
  [/sherwani/i, 7990, 12990],
  [/kabli set|panjabi set/i, 2990, 4990],
  [/panjabi|kabli/i, 1890, 4590],
  [/dhoti/i, 990, 1490],
  [/three piece/i, 2490, 5990],
  [/two piece/i, 1790, 3490],
  [/gown|kaftan/i, 2290, 4990],
  [/trench|blazer/i, 3490, 6490],
  [/jacket|bomber|windbreaker|husky|shacket/i, 2490, 4990],
  [/hoodie|sweatshirt|pullover|sweater|cardigan/i, 1490, 2790],
  [/kurti|tunic|dress/i, 1190, 2690],
  [/denim/i, 1590, 2490],
  [/pant|jogger|bottom|skirt/i, 1190, 2290],
  [/legging/i, 590, 990],
  [/polo/i, 890, 1490],
  [/t-shirt|tank|top/i, 590, 1290],
  [/shirt/i, 1290, 2490],
  [/shrug|vest/i, 990, 1690],
  [/shawl|poncho/i, 1290, 2990],
  [/scarf|dupatta/i, 690, 1490],
  [/frock/i, 990, 1990],
  [/backpack/i, 1490, 2990],
  [/wallet/i, 790, 1490],
  [/belt/i, 690, 1190],
  [/cap|muffler/i, 390, 790],
  [/sock/i, 190, 290],
  [/short/i, 590, 990],
];
const FABRICS: Record<Kind, string[]> = {
  ethnic: [
    "Premium Cotton",
    "Jacquard",
    "Viscose Blend",
    "Linen Blend",
    "Silk Touch",
  ],
  shirt: ["100% Cotton", "Oxford Cotton", "Poplin", "Linen Blend"],
  tee: ["Cotton Jersey", "Pique Cotton", "Combed Cotton"],
  bottom: ["Stretch Twill", "Denim", "Cotton Blend"],
  outer: ["Polyester", "Nylon Shell", "Fleece", "Acrylic Knit", "Wool Blend"],
  set: ["Cotton Lawn", "Georgette", "Viscose", "Cotton Voile"],
  dress: ["Georgette", "Chiffon", "Viscose", "Cotton Lawn"],
  wrap: ["Viscose", "Pashmina Blend", "Chiffon", "Cotton"],
  accessory: ["Genuine Leather", "Polyester", "Cotton Knit"],
  baby: ["Soft Organic Cotton", "Cotton Jersey"],
};
const FITS: Record<Kind, string[]> = {
  ethnic: ["Regular Fit", "Relaxed Fit"],
  shirt: ["Regular Fit", "Slim Fit"],
  tee: ["Regular Fit", "Relaxed Fit"],
  bottom: ["Slim Fit", "Regular Fit", "Straight Fit"],
  outer: ["Regular Fit", "Relaxed Fit"],
  set: ["Regular Fit", "Relaxed Fit"],
  dress: ["Flowy Fit", "A-Line"],
  wrap: ["Free Size"],
  accessory: ["One Size"],
  baby: ["Comfort Fit"],
};
const OCCASIONS: Record<Kind, string[]> = {
  ethnic: ["Eid & Festive", "Jummah", "Wedding"],
  shirt: ["Office", "Casual"],
  tee: ["Casual", "Everyday"],
  bottom: ["Everyday", "Casual"],
  outer: ["Winter", "Travel"],
  set: ["Eid & Festive", "Everyday"],
  dress: ["Party", "Eid & Festive"],
  wrap: ["Everyday", "Winter"],
  accessory: ["Everyday"],
  baby: ["Everyday", "Eid & Festive"],
};
const STYLE_WORDS: Record<Kind, string[]> = {
  ethnic: [
    "Embroidered",
    "Classic",
    "Festive",
    "Signature",
    "Minimal",
    "Heritage",
  ],
  shirt: ["Classic", "Tailored", "Everyday", "Smart"],
  tee: ["Essential", "Relaxed", "Signature", "Everyday"],
  bottom: ["Tailored", "Everyday", "Comfort", "Stretch"],
  outer: ["Urban", "Quilted", "Classic", "Lightweight"],
  set: ["Printed", "Embroidered", "Elegant", "Festive"],
  dress: ["Flowing", "Elegant", "Graceful", "Signature"],
  wrap: ["Soft", "Classic", "Elegant", "Printed"],
  accessory: ["Essential", "Classic", "Signature"],
  baby: ["Cozy", "Little", "Soft", "Sweet"],
};
function sizesFor(root: Root, kind: Kind, type: string) {
  if (kind === "accessory" || kind === "wrap") return ["Free Size"];
  if (root === "baby")
    return /newborn/i.test(type)
      ? ["0-3M", "3-6M", "6-12M"]
      : ["1-2Y", "2-3Y", "3-4Y"];
  if (root === "boys" || root === "girls")
    return ["3-4Y", "5-6Y", "7-8Y", "9-10Y", "11-12Y"];
  if (root === "men" && kind === "bottom") return ["30", "32", "34", "36"];
  if (root === "men") return ["M", "L", "XL", "XXL"];
  return ["S", "M", "L", "XL"];
}

function describe(input: {
  type: string;
  color: string;
  fabric: string;
  fit: string;
  occasion: string;
  root: Root;
  kind: Kind;
}) {
  const who = {
    men: "men",
    women: "women",
    boys: "boys",
    girls: "girls",
    baby: "little ones",
    accessories: "everyone",
  }[input.root];
  const lead =
    input.kind === "ethnic"
      ? `A ${input.color.toLowerCase()} ${input.type.toLowerCase()} made for ${who} who want modest, graceful style for Jummah, Eid and family gatherings.`
      : input.kind === "set" || input.kind === "dress"
        ? `This ${input.color.toLowerCase()} ${input.type.toLowerCase()} pairs modest coverage with an easy, flowing silhouette — elegant from morning to evening.`
        : input.kind === "outer"
          ? `Stay warm without compromising on style. This ${input.color.toLowerCase()} ${input.type.toLowerCase()} layers effortlessly over everyday and ethnic outfits.`
          : `A versatile ${input.color.toLowerCase()} ${input.type.toLowerCase()} for ${who}, designed for all-day comfort and a clean, modern look.`;
  return [
    `<p>${lead}</p>`,
    "<h3>Highlights</h3>",
    "<ul>",
    `<li><strong>Fabric:</strong> ${input.fabric}</li>`,
    `<li><strong>Fit:</strong> ${input.fit}</li>`,
    `<li><strong>Best for:</strong> ${input.occasion}</li>`,
    "<li>Breathable, skin-friendly finish suited to Bangladesh weather</li>",
    "</ul>",
    "<h3>Care</h3>",
    "<p>Gentle machine wash or hand wash in cold water. Do not bleach. Dry in shade and iron on medium heat.</p>",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Review content
// ---------------------------------------------------------------------------
const CUSTOMER_NAMES = [
  "Ayesha Rahman",
  "Fatima Akter",
  "Nusrat Jahan",
  "Sumaiya Islam",
  "Tasnim Haque",
  "Maliha Chowdhury",
  "Rafiq Ahmed",
  "Tanvir Hossain",
  "Arif Mahmud",
  "Sabbir Rahman",
  "Imran Kabir",
  "Nafis Iqbal",
  "Mehedi Hasan",
  "Shakil Ahmed",
  "Farhana Yasmin",
  "Rumana Sultana",
  "Sadia Afrin",
  "Jannatul Ferdous",
  "Tahmid Islam",
  "Zubair Hossain",
  "Raihan Kabir",
  "Mahin Chowdhury",
  "Lamia Hossain",
  "Anika Tabassum",
  "Samiha Karim",
  "Abdullah Al Mamun",
  "Yusuf Rahman",
  "Hasan Mahmud",
  "Nabila Rahman",
  "Ishrat Jahan",
] as const;
const REVIEW_TEXT: Record<number, string[]> = {
  5: [
    "Absolutely love it! The fabric feels premium and the stitching is neat. Delivery was quick too. Alhamdulillah, very happy.",
    "Exactly like the pictures. The colour is rich and the fit is perfect. Got so many compliments at the family dawat.",
    "Wore it for Eid and it was so comfortable the whole day. Will definitely order again from Aabru.",
    "Quality is outstanding for the price. Modest, elegant and very breathable. Highly recommended!",
    "Beautiful finishing and soft fabric. Packaging was lovely as well. JazakAllah khair Aabru team.",
    "My second purchase and once again top quality. Size chart was accurate.",
    "খুব সুন্দর! কাপড়ের মান অনেক ভালো, ডেলিভারিও দ্রুত পেয়েছি।",
  ],
  4: [
    "Very nice quality and fits well. Colour is slightly lighter than the photo but still looks great.",
    "Good product, comfortable fabric. Delivery took a day longer than expected.",
    "Nice design and good stitching. Would love more colour options.",
    "Happy with the purchase. Slightly loose, so consider one size down.",
  ],
  3: [
    "Decent quality for everyday wear. Expected the fabric to be a little thicker.",
    "It's okay. Fit is fine but the colour was different from what I expected.",
  ],
  2: [
    "Fabric is thinner than expected. Customer service was helpful with the exchange though.",
  ],
};

// ---------------------------------------------------------------------------
// Build the in-memory catalog
// ---------------------------------------------------------------------------
type CatalogItem = ReturnType<typeof buildCatalog>[number];

function buildCatalog() {
  const csvPath = path.join(DATA_DIR, "images.csv");
  if (!existsSync(csvPath))
    throw new Error(`Missing ${path.relative(ROOT, csvPath)}`);
  const rows = parseCsv(readFileSync(csvPath, "utf8")).filter(
    (row) => row.status === "downloaded" && row.product_url && row.file,
  );
  const byProduct = new Map<string, typeof rows>();
  for (const row of rows)
    byProduct.set(row.product_url, [
      ...(byProduct.get(row.product_url) ?? []),
      row,
    ]);

  const now = Date.now();
  const items = [...byProduct.entries()]
    .map(([url, productRows]) => {
      const first = productRows[0];
      const urlSlug = decodeURIComponent(
        new URL(url).pathname.split("/").filter(Boolean).pop() ?? "",
      ).toLowerCase();
      const images = [
        ...new Set(
          productRows.map((row) =>
            row.file
              .replace(/^TwelveBD_Dataset[\\/]images[\\/]/, "")
              .replace(/\\/g, "/"),
          ),
        ),
      ]
        .filter((rel) => existsSync(path.join(DATA_DIR, "images", rel)))
        .map(
          (rel) =>
            `${PUBLIC_PREFIX}/${rel.split("/").map(encodeURIComponent).join("/")}`,
        );
      if (!images.length) return null;

      const r = rng(urlSlug);
      const { root, group, type } = classify(first.product);
      const color = colorFromSlug(urlSlug);
      const segments = urlSlug.split("-");
      const seasonSegment = segments.find((part) =>
        /^t[a-z]?\d{2}$/.test(part),
      );
      const season = seasonSegment
        ? 2000 + Number(seasonSegment.slice(-2))
        : null;
      const styleCode =
        segments.slice(2, -1).join("-").toUpperCase() || urlSlug.toUpperCase();

      const [, min, max] = PRICE_RANGE.find(([re]) => re.test(type)) ?? [
        /./,
        990,
        1990,
      ];
      const audienceFactor =
        root === "boys" || root === "girls" ? 0.65 : root === "baby" ? 0.5 : 1;
      const basePrice = price90(between(r, min, max) * audienceFactor);
      const discount = r() < 0.4 ? pick(r, [10, 15, 20, 25, 30]) : 0;
      const originalPrice = discount
        ? price90(basePrice / (1 - discount / 100))
        : null;
      const fabric = pick(r, FABRICS[group.kind]);
      const fit = pick(r, FITS[group.kind]);
      const occasion = pick(r, OCCASIONS[group.kind]);
      const style = pick(r, STYLE_WORDS[group.kind]);
      const ageDays =
        season === 2026
          ? between(r, 1, 45)
          : season === 2025
            ? between(r, 46, 240)
            : season === 2024
              ? between(r, 241, 520)
              : between(r, 60, 400);
      const ethnicBoost =
        group.kind === "ethnic" || group.kind === "set" ? 2 : 1;
      const soldCount =
        Math.floor(r() * 180 * ethnicBoost) +
        (season === 2026 ? 0 : between(r, 0, 60));
      const sizes = sizesFor(root, group.kind, first.product);
      const sku = `${SKU_PREFIX}${urlSlug.toUpperCase()}`.slice(0, 120);

      return {
        sourceUrl: url,
        sourceCategory: decodeURIComponent(first.category),
        root,
        group,
        type,
        color,
        season,
        styleCode,
        sizes,
        fabric,
        fit,
        occasion,
        product: {
          name: `${style} ${AUDIENCE_LABEL[root]}${type} — ${color}`.replace(
            /\s+/g,
            " ",
          ),
          slug: urlSlug,
          sku,
          shortDesc: `${style} ${type.toLowerCase()} in ${color.toLowerCase()} · ${fabric} · ${fit}.`,
          description: describe({
            type,
            color,
            fabric,
            fit,
            occasion,
            root,
            kind: group.kind,
          }),
          model: styleCode,
          warranty: "7-day easy exchange on unworn items with tags",
          basePrice,
          originalPrice,
          currency: "BDT",
          weight:
            group.kind === "outer"
              ? 0.8
              : group.kind === "accessory"
                ? 0.25
                : root === "baby"
                  ? 0.15
                  : 0.45,
          dimensions: {
            length: 32,
            width: 26,
            height: group.kind === "outer" ? 8 : 4,
            unit: "cm",
          },
          image: images[0],
          gallery: images,
          soldCount,
          createdAt: new Date(now - ageDays * DAY - between(r, 0, DAY)),
          lowStockThreshold: 5,
          cartReminderMinutes: r() < 0.3 ? 60 : null,
        },
        variants: sizes.map((size, index) => ({
          sku: `${sku}-${slugify(size).toUpperCase() || "OS"}`.slice(0, 140),
          size,
          price: basePrice,
          costPrice: Math.round(basePrice * (0.48 + r() * 0.12)),
          stock: r() < 0.06 ? 0 : between(r, 4, 40),
          isDefault: index === Math.min(1, sizes.length - 1),
        })),
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  // Merchandising flags --------------------------------------------------
  const newest = [...items].sort(
    (a, b) => b.product.createdAt.getTime() - a.product.createdAt.getTime(),
  );
  const featuredPool = newest.filter((item) =>
    ["ethnic", "set", "dress"].includes(item.group.kind),
  );
  const featured = new Set(
    [...featuredPool.slice(0, 36), ...newest.slice(0, 12)].map(
      (item) => item.product.sku,
    ),
  );
  const best = new Set(
    [...items]
      .sort((a, b) => b.product.soldCount - a.product.soldCount)
      .slice(0, 30)
      .map((item) => item.product.sku),
  );
  const flash = new Set(
    items
      .filter(
        (item) =>
          item.product.originalPrice === null && item.product.soldCount > 40,
      )
      .sort((a, b) => b.product.soldCount - a.product.soldCount)
      .slice(0, 12)
      .map((item) => item.product.sku),
  );

  return items.map((item, index) => ({
    ...item,
    featured: featured.has(item.product.sku),
    bestSelling: best.has(item.product.sku),
    flashSale: flash.has(item.product.sku)
      ? { price: price90(item.product.basePrice * 0.8), sortOrder: index }
      : null,
  }));
}

// ---------------------------------------------------------------------------
// Database writes
// ---------------------------------------------------------------------------
async function ensureCategories(db: PrismaClient, catalog: CatalogItem[]) {
  const ids = new Map<string, number>();
  const upsert = async (
    slug: string,
    name: string,
    parentId: number | null,
    sortOrder: number,
    image: string | null,
    featured: boolean,
  ) => {
    const data = {
      name,
      parentId,
      sortOrder,
      isActive: true,
      deleted: false,
      showInHeader: true,
      showInFooter: parentId === null,
      featured,
      ...(image ? { image } : {}),
    };
    const row = await db.category.upsert({
      where: { slug },
      create: { slug, ...data },
      update: data,
      select: { id: true },
    });
    ids.set(slug, row.id);
    return row.id;
  };
  for (const [rootIndex, root] of ROOTS.entries()) {
    const members = catalog.filter((item) => item.root === root.slug);
    if (!members.length) continue;
    const cover = members.find((item) => item.featured) ?? members[0];
    const rootId = await upsert(
      root.slug,
      root.name,
      null,
      rootIndex,
      cover.product.image,
      rootIndex < 5,
    );
    const groupNames = [...new Set(members.map((item) => item.group.name))];
    const ordered = GROUPS[root.slug]
      .map((group) => group.name)
      .filter((name) => groupNames.includes(name));
    for (const [groupIndex, groupName] of ordered.entries()) {
      const groupMembers = members.filter(
        (item) => item.group.name === groupName,
      );
      const groupCover =
        groupMembers.find((item) => item.featured) ?? groupMembers[0];
      await upsert(
        childSlug(root.slug, groupName),
        groupName,
        rootId,
        groupIndex,
        groupCover.product.image,
        false,
      );
    }
  }
  return ids;
}
const childSlug = (root: Root, groupName: string) =>
  `${root}-${slugify(groupName)
    .replace(new RegExp(`^${root}-`), "")
    .replace(/^(men-s|women-s|boys|girls)-/, "")}`;

async function ensureAttributes(db: PrismaClient, categoryIds: number[]) {
  const names = ["Fabric", "Fit", "Occasion", "Color"] as const;
  const ids: Record<(typeof names)[number], number> = {
    Fabric: 0,
    Fit: 0,
    Occasion: 0,
    Color: 0,
  };
  for (const name of names) {
    const existing = await db.attribute.findFirst({
      where: { name },
      select: { id: true },
    });
    ids[name] =
      existing?.id ??
      (
        await db.attribute.create({
          data: { name, type: name === "Color" ? "COLOR" : "SELECT" },
          select: { id: true },
        })
      ).id;
  }
  for (const categoryId of categoryIds) {
    for (const [sortOrder, name] of names.entries()) {
      await db.categoryAttribute.upsert({
        where: {
          categoryId_attributeId: { categoryId, attributeId: ids[name] },
        },
        create: {
          categoryId,
          attributeId: ids[name],
          isFilterable: true,
          sortOrder,
        },
        update: { isFilterable: true, sortOrder },
      });
    }
  }
  const valueCache = new Map<string, number>();
  const valueId = async (attributeId: number, value: string) => {
    const key = `${attributeId}:${value}`;
    if (valueCache.has(key)) return valueCache.get(key)!;
    const found = await db.attributeValue.findFirst({
      where: { attributeId, value },
      select: { id: true },
    });
    const id =
      found?.id ??
      (
        await db.attributeValue.create({
          data: { attributeId, value },
          select: { id: true },
        })
      ).id;
    valueCache.set(key, id);
    return id;
  };
  return { ids, valueId };
}

async function seedReviews(
  db: PrismaClient,
  catalog: CatalogItem[],
  productIds: Map<string, number>,
) {
  const users = [];
  for (const [index, name] of CUSTOMER_NAMES.entries()) {
    const email = `customer${String(index + 1).padStart(2, "0")}@${SEED_EMAIL_DOMAIN}`;
    // No password: these demo customers cannot sign in.
    users.push(
      await db.user.upsert({
        where: { email },
        create: {
          email,
          name,
          role: "user",
          emailVerified: new Date(),
          note: "Aabru seed customer (reviews only)",
        },
        update: { name },
        select: { id: true },
      }),
    );
  }
  const userIds = users.map((user) => user.id);
  await db.review.deleteMany({ where: { userId: { in: userIds } } });

  const reviews: Prisma.ReviewCreateManyInput[] = [];
  for (const item of catalog) {
    const productId = productIds.get(item.product.sku);
    if (!productId) continue;
    const r = rng(`reviews:${item.product.sku}`);
    const chance = item.bestSelling
      ? 1
      : item.featured
        ? 0.8
        : item.product.soldCount > 60
          ? 0.55
          : 0.18;
    if (r() > chance) continue;
    const count = item.bestSelling ? between(r, 4, 8) : between(r, 1, 5);
    const reviewers = [...userIds].sort(() => r() - 0.5).slice(0, count);
    for (const userId of reviewers) {
      const roll = r();
      const rating = roll < 0.58 ? 5 : roll < 0.88 ? 4 : roll < 0.97 ? 3 : 2;
      const sinceCreated = Math.max(
        1,
        (Date.now() - item.product.createdAt.getTime()) / DAY,
      );
      reviews.push({
        productId,
        userId,
        rating,
        comment: pick(r, REVIEW_TEXT[rating]),
        feature: false,
        createdAt: new Date(
          item.product.createdAt.getTime() +
            Math.max(1, r() * sinceCreated) * DAY * 0.95,
        ),
      });
    }
  }
  // Feature a varied set of strong reviews for the homepage marquee.
  const seenText = new Set<string>();
  const seenProduct = new Set<number>();
  for (const review of reviews
    .filter((item) => item.rating === 5)
    .sort((a, b) => (b.comment?.length ?? 0) - (a.comment?.length ?? 0))) {
    if (
      seenProduct.has(review.productId) ||
      (seenText.has(review.comment ?? "") && seenText.size < 7)
    )
      continue;
    review.feature = true;
    seenText.add(review.comment ?? "");
    seenProduct.add(review.productId);
    if (seenProduct.size >= 18) break;
  }
  await db.review.createMany({ data: reviews });

  // Keep the denormalised rating columns in sync with every review (seeded or real).
  const stats = await db.review.groupBy({
    by: ["productId"],
    where: { productId: { in: [...productIds.values()] } },
    _avg: { rating: true },
    _count: { _all: true },
  });
  for (const stat of stats) {
    await db.product.update({
      where: { id: stat.productId },
      data: {
        ratingAvg: Math.round((stat._avg.rating ?? 0) * 10) / 10,
        ratingCount: stat._count._all,
      },
    });
  }
  return {
    customers: userIds.length,
    reviews: reviews.length,
    featured: reviews.filter((item) => item.feature).length,
  };
}

async function seedBanners(db: PrismaClient, catalog: CatalogItem[]) {
  const byRoot = (root: Root) =>
    catalog.find((item) => item.root === root && item.featured) ??
    catalog.find((item) => item.root === root);
  const men = byRoot("men"),
    women = byRoot("women"),
    girls = byRoot("girls"),
    boys = byRoot("boys");
  const banners = [
    men && {
      type: "HERO",
      position: 1,
      title: "The Eid Panjabi Edit",
      subtitle: "New season 2026",
      description:
        "Handpicked panjabi and ethnic wear for Jummah, Eid and every celebration.",
      buttonText: "Shop men",
      buttonLink: "/ecommerce/collections/men",
      image:
        "/api/upload/banners/1795864729007-7e74a544-ChatGPT-Image-Nov-28-2026-05_14_22-PM-1.png",
      mobileImage:
        "/api/upload/banners/1795864735206-b658b308-ChatGPT-Image-Nov-28-2026-05_14_22-PM-1.png",
    },
    women && {
      type: "HERO",
      position: 2,
      title: "Modesty, beautifully redefined",
      subtitle: "Women's collection",
      description:
        "Kurti, three-piece and gowns in flowing, breathable fabrics.",
      buttonText: "Shop women",
      buttonLink: "/ecommerce/collections/women",
      image:
        "/api/upload/banners/1795864757700-c830bcf1-ChatGPT-Image-Nov-28-2026-05_14_23-PM-2.png",
      mobileImage:
        "/api/upload/banners/1795864763257-4a2cfd92-ChatGPT-Image-Nov-28-2026-05_14_23-PM-2.png",
    },
    girls && {
      type: "HERO",
      position: 3,
      title: "Little ones, big celebrations",
      subtitle: "Kids collection",
      description: "Festive frocks, panjabi and sets for boys and girls.",
      buttonText: "Shop kids",
      buttonLink: "/ecommerce/collections/girls",
      image:
        "/api/upload/banners/1795864746630-6d0b005f-ChatGPT-Image-Nov-28-2026-05_14_24-PM-3.png",
      mobileImage:
        "/api/upload/banners/1795864746630-6d0b005f-ChatGPT-Image-Nov-28-2026-05_14_24-PM-3.png",
    },
    women && {
      type: "BANNER1",
      position: 1,
      title: "Up to 30% off selected styles",
      subtitle: "Season sale",
      buttonText: "Shop the sale",
      buttonLink: "/ecommerce/products?sort=popular",
      image:
        "/api/upload/banners/1795866125178-12ddcf36-ChatGPT-Image-Nov-28-2026-05_22_57-PM.png",
      mobileImage:
        "/api/upload/banners/1795866146586-240416bc-ChatGPT-Image-Nov-28-2026-05_14_28-PM-6.png",
    },
    boys && {
      type: "BANNER2",
      position: 1,
      title: "Winter layers are here",
      subtitle: "Outerwear",
      buttonText: "Explore winterwear",
      buttonLink: "/ecommerce/products?q=jacket",
      image:
        "/api/upload/banners/1795866061541-5b7e3902-ChatGPT-Image-Nov-28-2026-05_14_26-PM-4.png",
      mobileImage:
        "/api/upload/banners/1795866092481-e9fb9d35-ChatGPT-Image-Nov-28-2026-05_14_26-PM-4.png",
    },
    men && {
      type: "PROMOTION",
      position: 1,
      title: "Free delivery on orders over ৳3,000",
      subtitle: "Limited time",
      description: "Nationwide delivery with easy 7-day exchange.",
      buttonText: "Start shopping",
      buttonLink: "/ecommerce/products",
      image:
        "/api/upload/banners/1795866262722-15d9883a-Lavender-Luxury-Modest-Fashion-Gift-Set.png",
      mobileImage:
        "/api/upload/banners/1795866301540-0348073d-Lavender-Luxury-Modest-Fashion-Gift-Set-2.png",
    },
  ].filter(Boolean) as Array<Prisma.BannerCreateInput>;
  let created = 0;
  for (const banner of banners) {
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

async function importCatalog(db: PrismaClient, catalog: CatalogItem[]) {
  const categoryIds = await ensureCategories(db, catalog);
  const brand = await db.brand.upsert({
    where: { slug: "aabru" },
    create: { name: "Aabru", slug: "aabru", logo: "/aabru/logo.png" },
    update: { deleted: false },
    select: { id: true },
  });
  const vatClass = await db.vatClass.findFirst({
    orderBy: { id: "asc" },
    select: { id: true },
  });
  let warehouse = await db.warehouse.findFirst({
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
    select: { id: true },
  });
  if (!warehouse)
    warehouse = await db.warehouse.create({
      data: {
        name: "Main Warehouse",
        code: "MAIN",
        country: "BD",
        isDefault: true,
      },
      select: { id: true },
    });
  const leafIds = [...categoryIds.entries()]
    .filter(([slug]) => !ROOTS.some((root) => root.slug === slug))
    .map(([, id]) => id);
  const attributes = await ensureAttributes(db, leafIds);

  const existing = new Map(
    (
      await db.product.findMany({
        where: { sku: { in: catalog.map((item) => item.product.sku) } },
        select: { id: true, sku: true },
      })
    ).map((row) => [row.sku!, row.id]),
  );
  const productIds = new Map<string, number>();
  const now = Date.now();
  let created = 0,
    updated = 0;

  for (const item of catalog) {
    const categoryId =
      categoryIds.get(childSlug(item.root, item.group.name)) ??
      categoryIds.get(item.root)!;
    const scalar = {
      ...item.product,
      type: "PHYSICAL" as const,
      categoryId,
      brandId: brand.id,
      VatClassId: vatClass?.id ?? null,
      available: true,
      deleted: false,
      featured: item.featured,
      bestSelling: item.bestSelling,
      flashSaleEnabled: Boolean(item.flashSale),
      flashSalePrice: item.flashSale?.price ?? null,
      flashSaleStartsAt: item.flashSale ? new Date(now - DAY) : null,
      flashSaleEndsAt: item.flashSale ? new Date(now + 10 * DAY) : null,
      flashSaleSortOrder: item.flashSale?.sortOrder ?? 0,
    };
    const attributeRows = await Promise.all(
      (
        [
          ["Fabric", item.fabric],
          ["Fit", item.fit],
          ["Occasion", item.occasion],
          ["Color", item.color],
        ] as const
      ).map(async ([name, value]) => ({
        attributeId: attributes.ids[name],
        value,
        valueText: value,
        attributeValueId: await attributes.valueId(attributes.ids[name], value),
      })),
    );

    const existingId = existing.get(item.product.sku);
    if (existingId) {
      const {
        createdAt: _createdAt,
        soldCount: _soldCount,
        ...refresh
      } = scalar;
      await db.product.update({
        where: { id: existingId },
        data: {
          ...refresh,
          attributes: { deleteMany: {}, create: attributeRows },
        },
      });
      productIds.set(item.product.sku, existingId);
      updated++;
      continue;
    }
    const row = await db.product.create({
      data: {
        ...scalar,
        attributes: { create: attributeRows },
        variantOptions: {
          create: [
            {
              name: "Color",
              position: 0,
              values: { create: [{ value: item.color, position: 0 }] },
            },
            {
              name: "Size",
              position: 1,
              values: {
                create: item.sizes.map((value, position) => ({
                  value,
                  position,
                })),
              },
            },
          ],
        },
        variants: {
          create: item.variants.map((variant) => ({
            sku: variant.sku,
            price: variant.price,
            costPrice: variant.costPrice,
            currency: "BDT",
            stock: variant.stock,
            options: { Color: item.color, Size: variant.size },
            colorImage: item.product.image,
            isDefault: variant.isDefault,
            active: true,
            lowStockThreshold: 3,
            stockLevels: {
              create: {
                warehouseId: warehouse.id,
                quantity: variant.stock,
                reserved: 0,
              },
            },
          })),
        },
      },
      select: { id: true },
    });
    productIds.set(item.product.sku, row.id);
    created++;
  }

  // Hide leftover template categories that no longer hold any live product.
  const aabruCategoryIds = [...categoryIds.values()];
  const hidden = await db.category.updateMany({
    where: {
      id: { notIn: aabruCategoryIds },
      showInHeader: true,
      products: { none: { deleted: false } },
    },
    data: { showInHeader: false, showInFooter: false },
  });

  return {
    categories: categoryIds.size,
    created,
    updated,
    productIds,
    hiddenTemplateCategories: hidden.count,
    vatClassLinked: Boolean(vatClass),
  };
}

export async function seedAabru(options: { apply?: boolean } = {}) {
  const catalog = buildCatalog();
  const summary = {
    products: catalog.length,
    roots: Object.fromEntries(
      ROOTS.map((root) => [
        root.name,
        catalog.filter((item) => item.root === root.slug).length,
      ]),
    ),
    subcategories: Object.fromEntries(
      [...new Set(catalog.map((item) => `${item.root}/${item.group.name}`))]
        .sort()
        .map((key) => [
          key,
          catalog.filter((item) => `${item.root}/${item.group.name}` === key)
            .length,
        ]),
    ),
    featured: catalog.filter((item) => item.featured).length,
    bestSelling: catalog.filter((item) => item.bestSelling).length,
    flashSale: catalog.filter((item) => item.flashSale).length,
    discounted: catalog.filter((item) => item.product.originalPrice).length,
    newIn45Days: catalog.filter(
      (item) => Date.now() - item.product.createdAt.getTime() < 45 * DAY,
    ).length,
    variants: catalog.reduce((sum, item) => sum + item.variants.length, 0),
    sample: catalog
      .slice(0, 3)
      .map((item) => ({
        name: item.product.name,
        sku: item.product.sku,
        price: item.product.basePrice,
        category: `${item.root} › ${item.group.name}`,
        image: item.product.image,
      })),
  };
  console.log(JSON.stringify(summary, null, 2));
  if (!options.apply) {
    console.log(
      "Validation only. Re-run with --apply to write to the database.",
    );
    return;
  }

  loadEnvConfig(ROOT);
  if (!process.env.DATABASE_URL?.trim())
    throw new Error("DATABASE_URL is required to apply the Aabru seed.");
  const { PrismaClient } = await import("../generated/prisma/index.js");
  const db = new PrismaClient();
  try {
    const result = await importCatalog(db, catalog);
    const reviews = await seedReviews(db, catalog, result.productIds);
    const banners = await seedBanners(db, catalog);
    const identity = await seedSiteIdentity(db);
    console.log(
      JSON.stringify(
        {
          categories: result.categories,
          productsCreated: result.created,
          productsUpdated: result.updated,
          hiddenTemplateCategories: result.hiddenTemplateCategories,
          vatClassLinked: result.vatClassLinked,
          ...reviews,
          bannersCreated: banners,
          siteSettings: identity,
        },
        null,
        2,
      ),
    );
    console.log(
      "Run `npm run dev` and open / to see the seeded storefront. Cached pages refresh within ~2 minutes.",
    );
  } finally {
    await db.$disconnect();
  }
}

// Allow `tsx prisma/aabru-seed.ts [--apply]`.
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(ROOT, "prisma", "aabru-seed.ts")
) {
  seedAabru({ apply: process.argv.includes("--apply") }).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
