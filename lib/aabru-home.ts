import { connection } from "next/server";
import { unstable_cache } from "next/cache";
import type { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";
import { catalogProductSelect, serializeCatalogProduct } from "@/lib/storefront-catalog";
import { getEffectiveStorefrontCategoryIds } from "@/lib/category-navigation-server";
import { getDisabledStorefrontProductTypes } from "@/lib/store-feature-gates-server";
import { getBookProductVisibilityWhere } from "@/lib/book-product-visibility-server";
import type { FeatureControlledProductType } from "@/lib/store-features";
import { AABRU_DEFAULT_BANNERS } from "@/lib/aabru-default-banners";

/** How many products each homepage product section shows. */
export const NEW_ARRIVALS_LIMIT = 15; // 5 per row x 3 rows on desktop
export const BEST_SELLERS_LIMIT = 10; // 5 per row x 2 rows on desktop

export type AabruBanner = {
  id: number;
  title: string;
  subtitle: string | null;
  description: string | null;
  image: string;
  mobileImage: string | null;
  buttonText: string | null;
  buttonLink: string | null;
  type: "HERO" | "BANNER1" | "BANNER2" | "PROMOTION" | "POPUP";
  position: number;
  startDate: number | null;
  endDate: number | null;
};

export type AabruReview = {
  id: number;
  rating: number;
  comment: string;
  name: string;
  image: string | null;
  product: { name: string; slug: string };
};

const readBanners = unstable_cache(async (): Promise<AabruBanner[]> => {
  const banners = await prisma.banner.findMany({
    where: { isActive: true, type: { in: ["HERO", "BANNER1", "BANNER2", "PROMOTION"] } },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: {
      id: true, title: true, subtitle: true, description: true, image: true, mobileImage: true,
      buttonText: true, buttonLink: true, type: true, position: true, startDate: true, endDate: true,
    },
  });
  return banners.map(banner => ({
    ...banner,
    startDate: banner.startDate?.getTime() ?? null,
    endDate: banner.endDate?.getTime() ?? null,
  }));
}, ["aabru-home-banners-v1"], { revalidate: 120, tags: ["editorial-banners", "banners"] });

/** Active banners grouped by slot; schedules are evaluated per request. */
export async function getAabruBanners() {
  await connection();
  const now = Date.now();
  const live = (await readBanners().catch(() => [] as AabruBanner[])).filter(banner =>
    banner.image?.trim() &&
    (banner.startDate === null || banner.startDate <= now) &&
    (banner.endDate === null || banner.endDate >= now));
  const hero = live.filter(banner => banner.type === "HERO");
  const carousel = live.filter(banner => banner.type === "BANNER1" || banner.type === "BANNER2");
  const promotion = live.find(banner => banner.type === "PROMOTION") ?? null;
  // Empty slots fall back to the seeded default banners.
  return {
    hero: hero.length ? hero : DEFAULT_BANNERS.filter(banner => banner.type === "HERO"),
    carousel: carousel.length ? carousel : DEFAULT_BANNERS.filter(banner => banner.type === "BANNER1" || banner.type === "BANNER2"),
    promotion: promotion ?? DEFAULT_BANNERS.find(banner => banner.type === "PROMOTION") ?? null,
  };
}

/** Seed defaults shaped like DB banners; negative ids never collide with real rows. */
const DEFAULT_BANNERS: AabruBanner[] = AABRU_DEFAULT_BANNERS.map((banner, index) => ({
  ...banner,
  id: -(index + 1),
  startDate: null,
  endDate: null,
}));

const readProducts = unstable_cache(
  async (kind: "new" | "best", categories: string, disabled: string, visibility: string) => {
    const disabledTypes = JSON.parse(disabled) as FeatureControlledProductType[];
    const where: Prisma.ProductWhereInput = {
      deleted: false,
      available: true,
      categoryId: { in: JSON.parse(categories) as number[] },
      ...(disabledTypes.length ? { type: { notIn: disabledTypes } } : {}),
      AND: [JSON.parse(visibility) as Prisma.ProductWhereInput],
    };
    if (kind === "new") {
      const products = await prisma.product.findMany({
        where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: NEW_ARRIVALS_LIMIT, select: catalogProductSelect,
      });
      return products.map(serializeCatalogProduct);
    }
    // Admin-curated best sellers first; top up with real sales when fewer are flagged.
    const curated = await prisma.product.findMany({
      where: { ...where, bestSelling: true },
      orderBy: [{ soldCount: "desc" }, { updatedAt: "desc" }],
      take: BEST_SELLERS_LIMIT,
      select: catalogProductSelect,
    });
    const topUp = curated.length < BEST_SELLERS_LIMIT
      ? await prisma.product.findMany({
        where: { ...where, bestSelling: false, soldCount: { gt: 0 } },
        orderBy: [{ soldCount: "desc" }, { updatedAt: "desc" }],
        take: BEST_SELLERS_LIMIT - curated.length,
        select: catalogProductSelect,
      })
      : [];
    return [...curated, ...topUp].map(serializeCatalogProduct);
  },
  ["aabru-home-products-v1"],
  { revalidate: 120, tags: ["storefront-catalog", "products", "categories", "store-features"] },
);

async function productScope() {
  const [categories, disabled, visibility] = await Promise.all([
    getEffectiveStorefrontCategoryIds(), getDisabledStorefrontProductTypes(), getBookProductVisibilityWhere(),
  ]);
  return [JSON.stringify(categories), JSON.stringify(disabled), JSON.stringify(visibility)] as const;
}

export async function getAabruNewArrivals() {
  return readProducts("new", ...(await productScope()));
}

export async function getAabruBestSellers() {
  return readProducts("best", ...(await productScope()));
}

export type AabruProduct = Awaited<ReturnType<typeof getAabruNewArrivals>>[number];

export const getAabruReviews = unstable_cache(async (): Promise<AabruReview[]> => {
  const select = {
    id: true, rating: true, comment: true,
    user: { select: { name: true, image: true } },
    product: { select: { name: true, slug: true } },
  } as const;
  const base: Prisma.ReviewWhereInput = { comment: { not: null }, product: { deleted: false, available: true } };
  let reviews = await prisma.review.findMany({
    where: { ...base, feature: true }, orderBy: { createdAt: "desc" }, take: 16, select,
  });
  if (reviews.length < 4) {
    reviews = await prisma.review.findMany({
      where: { ...base, rating: { gte: 4 } }, orderBy: [{ feature: "desc" }, { createdAt: "desc" }], take: 16, select,
    });
  }
  return reviews
    .filter(review => review.comment?.trim())
    .map(review => ({
      id: review.id,
      rating: Math.max(1, Math.min(5, review.rating)),
      comment: review.comment!.trim(),
      name: review.user?.name?.trim() || "Aabru customer",
      image: review.user?.image ?? null,
      product: review.product,
    }));
}, ["aabru-home-reviews-v1"], { revalidate: 300, tags: ["reviews", "products"] });

/** Detects whether a banner media URL points at a video rather than an image. */
export function bannerMediaKind(url: string): { kind: "image" } | { kind: "video" } | { kind: "embed"; src: string } {
  const value = url.trim();
  const youtube = value.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  if (youtube) {
    const id = youtube[1];
    return { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&rel=0` };
  }
  const vimeo = value.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo) return { kind: "embed", src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1&muted=1&loop=1&background=1` };
  if (/\.(mp4|webm|ogg|mov|m3u8)(\?|#|$)/i.test(value)) return { kind: "video" };
  return { kind: "image" };
}
