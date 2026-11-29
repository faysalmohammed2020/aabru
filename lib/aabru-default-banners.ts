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
    image:
      "/api/upload/banners/1795864729007-7e74a544-ChatGPT-Image-Nov-28-2026-05_14_22-PM-1.png",
    mobileImage:
      "/api/upload/banners/1795864735206-b658b308-ChatGPT-Image-Nov-28-2026-05_14_22-PM-1.png",
  },
  {
    type: "HERO",
    position: 2,
    title: "Modesty, beautifully redefined",
    subtitle: "Women's collection",
    description: "Kurti, three-piece and gowns in flowing, breathable fabrics.",
    buttonText: "Shop women",
    buttonLink: "/ecommerce/collections/women",
    image:
      "/api/upload/banners/1795864757700-c830bcf1-ChatGPT-Image-Nov-28-2026-05_14_23-PM-2.png",
    mobileImage:
      "/api/upload/banners/1795864763257-4a2cfd92-ChatGPT-Image-Nov-28-2026-05_14_23-PM-2.png",
  },
  {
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
  {
    type: "BANNER1",
    position: 1,
    title: "Up to 30% off selected styles",
    subtitle: "Season sale",
    description: null,
    buttonText: "Shop the sale",
    buttonLink: "/ecommerce/products?sort=popular",
    image:
      "/api/upload/banners/1795866125178-12ddcf36-ChatGPT-Image-Nov-28-2026-05_22_57-PM.png",
    mobileImage:
      "/api/upload/banners/1795866146586-240416bc-ChatGPT-Image-Nov-28-2026-05_14_28-PM-6.png",
  },
  {
    type: "BANNER2",
    position: 1,
    title: "Winter layers are here",
    subtitle: "Outerwear",
    description: null,
    buttonText: "Explore winterwear",
    buttonLink: "/ecommerce/products?q=jacket",
    image:
      "/api/upload/banners/1795866061541-5b7e3902-ChatGPT-Image-Nov-28-2026-05_14_26-PM-4.png",
    mobileImage:
      "/api/upload/banners/1795866092481-e9fb9d35-ChatGPT-Image-Nov-28-2026-05_14_26-PM-4.png",
  },
  {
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
];
