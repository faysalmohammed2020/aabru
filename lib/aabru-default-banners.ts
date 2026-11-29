/**
 * Default Aabru homepage banners.
 *
 * Single source of truth for both the site seed (prisma/aabru-site-seed.ts)
 * and the storefront fallback (lib/aabru-home.ts): when a banner slot has no
 * live banner in the database, these are shown instead.
 *
 * Keep this file free of `@/` imports so the tsx seed can load it directly.
 */
export type DefaultBannerType = "HERO" | "BANNER1" | "BANNER2" | "PROMOTION";

export type DefaultBanner = {
  type: DefaultBannerType;
  position: number;
  title: string;
  subtitle: string | null;
  description: string | null;
  buttonText: string | null;
  buttonLink: string | null;
  image: string;
  mobileImage: string | null;
};

export const AABRU_DEFAULT_BANNERS: readonly DefaultBanner[] = [
  {
    type: "HERO",
    position: 1,
    title: "The Eid Panjabi Edit",
    subtitle: "New season 2026",
    description:
      "Handpicked panjabi and ethnic wear for Jummah, Eid and every celebration.",
    buttonText: "Shop men",
    buttonLink: "/ecommerce/collections/men",
    image: "/aabru/banners/hero-men.png",
    mobileImage: "/api/upload/banners/1795954690445-628831e9-Mauve-Kurta-in-a-Warm-Archway.png",
  },
  {
    type: "HERO",
    position: 2,
    title: "Modesty, beautifully redefined",
    subtitle: "Women's collection",
    description: "Kurti, three-piece and gowns in flowing, breathable fabrics.",
    buttonText: "Shop women",
    buttonLink: "/ecommerce/collections/women",
    image: "/aabru/banners/hero-women.png",
    mobileImage: "/api/upload/banners/1795954979360-0d67547b-ChatGPT-Image-Nov-29-2026-06_21_59-PM-5.png",
  },
  {
    type: "HERO",
    position: 3,
    title: "Little ones, big celebrations",
    subtitle: "Kids collection",
    description: "Festive frocks, panjabi and sets for boys and girls.",
    buttonText: "Shop kids",
    buttonLink: "/ecommerce/collections/girls",
    image: "/aabru/banners/hero-kids.png",
    mobileImage: "/api/upload/banners/1795954970027-699ef7e3-ChatGPT-Image-Nov-29-2026-06_22_00-PM-6.png",
  },
  {
    type: "BANNER1",
    position: 1,
    title: "Up to 30% off selected styles",
    subtitle: "Season sale",
    description: null,
    buttonText: "Shop the sale",
    buttonLink: "/ecommerce/products?sort=popular",
    image: "/aabru/banners/sale.png",
    mobileImage: "/api/upload/banners/1795955115275-57ce0169-ChatGPT-Image-Nov-28-2026-05_14_26-PM-4.png",
  },
  {
    type: "BANNER2",
    position: 1,
    title: "Winter layers are here",
    subtitle: "Outerwear",
    description: null,
    buttonText: "Explore winterwear",
    buttonLink: "/ecommerce/products?q=jacket",
    image: "/aabru/banners/winter.png",
    mobileImage: "/api/upload/banners/1795955021309-b3ae4894-ChatGPT-Image-Nov-29-2026-06_21_57-PM-3.png",
  },
  {
    type: "PROMOTION",
    position: 1,
    title: "Free delivery on orders over ৳3,000",
    subtitle: "Limited time",
    description: "Nationwide delivery with easy 7-day exchange.",
    buttonText: "Start shopping",
    buttonLink: "/ecommerce/products",
    image: "/aabru/banners/promotion.png",
    mobileImage: "/aabru/banners/promotion-mobile.png",
  },
];
