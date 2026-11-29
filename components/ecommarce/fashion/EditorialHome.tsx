import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { HomeMotion } from "./HomeMotion";
import { getCentroCategories, type CentroCategory } from "@/lib/centro-navigation";
import { getAabruBanners, getAabruBestSellers, getAabruNewArrivals, getAabruReviews, type AabruProduct } from "@/lib/aabru-home";
import { BannerSlider } from "./aabru/BannerSlider";
import { AabruProductCard } from "./aabru/AabruProductCard";
import { PromotionMedia } from "./aabru/PromotionMedia";
import { ReviewMarquee } from "./aabru/ReviewMarquee";

const collection = (slug: string) => `/ecommerce/collections/${slug}`;

function SectionHeading({ eyebrow, title, href, linkLabel, id }: { eyebrow: string; title: React.ReactNode; href?: string; linkLabel?: string; id: string }) {
  return <div className="aabru-section-head" data-reveal="">
    <div><span className="aabru-eyebrow">{eyebrow}</span><h2 id={id}>{title}</h2></div>
    {href ? <Link className="aabru-link" href={href}>{linkLabel} <ArrowRight size={16} /></Link> : null}
  </div>;
}

function HeroFallback() {
  return <section className="aabru-hero-fallback" aria-labelledby="aabru-hero-title">
    <div className="aabru-container">
      <div className="aabru-hero-fallback-copy">
        <span className="aabru-eyebrow">Modern Islamic fashion</span>
        <h1 id="aabru-hero-title">Modesty,<br /><em>beautifully</em> redefined.</h1>
        <p>Panjabi, jubba, thobe, borka and abaya — thoughtfully tailored for faith, comfort and every celebration.</p>
        <div className="aabru-hero-actions"><Link className="aabru-btn aabru-btn-primary" href="/ecommerce/products?sort=newest">Shop new arrivals <ArrowRight size={16} /></Link><Link className="aabru-btn aabru-btn-ghost" href="/ecommerce/products">Explore all</Link></div>
      </div>
      <div className="aabru-hero-fallback-art" aria-hidden="true"><span /><span /><span /></div>
    </div>
  </section>;
}

function CategoryBento({ categories }: { categories: CentroCategory[] }) {
  if (!categories.length) return null;
  const [lead, ...rest] = categories;
  const tile = (category: CentroCategory, large = false) => <Link key={category.id} href={collection(category.slug)} className={`aabru-bento-tile${large ? " aabru-bento-lead" : ""}`}>
    <img src={category.image || "/placeholder.svg"} alt="" loading="lazy" />
    <span className="aabru-bento-label"><strong>{category.name}</strong>{large ? <small>{category.productCount} pieces · Shop now</small> : null}<ArrowUpRight size={large ? 20 : 16} aria-hidden="true" /></span>
  </Link>;
  return <section className="aabru-container aabru-section" aria-labelledby="aabru-categories-title">
    <SectionHeading id="aabru-categories-title" eyebrow="Shop by category" title={<>Curated for <em>every</em> occasion</>} href="/ecommerce/products" linkLabel="All categories" />
    <div className="aabru-bento" data-count={categories.length} data-reveal="">
      {tile(lead, true)}
      {rest.length ? <div className="aabru-bento-grid">{rest.map(category => tile(category))}</div> : null}
    </div>
  </section>;
}

function ProductSection({ id, eyebrow, title, href, linkLabel, products, badge, variant }: { id: string; eyebrow: string; title: React.ReactNode; href: string; linkLabel: string; products: AabruProduct[]; badge?: string; variant: "new" | "best" }) {
  if (!products.length) return null;
  return <section className={`aabru-section${variant === "best" ? " aabru-section-tinted" : ""}`} aria-labelledby={id}>
    <div className="aabru-container">
      <SectionHeading id={id} eyebrow={eyebrow} title={title} href={href} linkLabel={linkLabel} />
      <div className="aabru-product-grid" data-reveal="">
        {products.map((product, index) => <AabruProductCard key={product.id} product={product} badge={variant === "best" ? (index < 3 ? `#${index + 1} Best seller` : badge) : badge} />)}
      </div>
    </div>
  </section>;
}

function AboutSection() {
  const letters = [
    { letter: "a", photos: ["mens-panjabi/15451841003746-51761176805602.png", "mens-panjabi/15451841069282-51759735865570.jpg"] },
    { letter: "a", photos: ["womens-scarf/9195425923298-49392270082274.jpg", "womens-scarf/9195426513122-49399361306850.jpg"] },
    { letter: "b", photos: ["mens-panjabi-set/9108062994658-48235501224162.jpg", "mens-panjabi-set/9108063060194-48235383128290.jpg"] },
    { letter: "r", photos: ["womens-scarf/9195426414818-49399245832418.jpg", "eid24-mens-panjabi/8373814493410-51463389118690.jpg"] },
    { letter: "u", photos: ["mens-panjabi/15451841593570-51761084137698.png", "eid24-mens-panjabi/8373814558946-51463058555106.jpg"] },
  ];
  return <section className="aabru-section bg-[var(--a-surface)]" id="about" aria-labelledby="aabru-about-title">
    <div className="aabru-container flex flex-col items-center gap-[clamp(36px,_4vw,_58px)]">
      <div className="max-w-[740px] text-center [&_.aabru-eyebrow]:text-[12px] [&_.aabru-eyebrow]:tracking-[.2em] [&_h2]:[margin:24px_0_22px] [&_h2]:[font-family:var(--font-editorial-sans),_var(--font-geist-sans),_Arial,_sans-serif] [&_h2]:text-[clamp(30px,_3.1vw,_44px)] [&_h2]:font-medium [&_h2]:leading-[1.45] [&_h2]:tracking-[-.045em] [&_h2]:text-[var(--a-strong)] [&_>_p]:max-w-[55ch] [&_>_p]:[margin:0_auto] [&_>_p]:text-[16px] [&_>_p]:leading-[1.8] [&_>_p]:[text-wrap:pretty] max-[768px]:[&_h2]:text-[clamp(26px,_5.8vw,_36px)]" data-reveal="">
        <span className="aabru-eyebrow"><Sparkles size={13} aria-hidden="true" /> About Aabru</span>
        <h2 id="aabru-about-title">Modesty meets <em className="inline-block mx-[.12em] px-[.5em] pt-[.15em] pb-[.18em] bg-[#ff772d] !text-white [font-family:Impact,Arial,sans-serif] text-[.82em] !not-italic font-bold leading-[1.1] tracking-[-.015em] rotate-[8deg]">Luxury</em>.<br />A <em className="inline-block mx-[.12em] px-[.3em] pb-[.05em] bg-[var(--a-brand)] !text-white [font-family:var(--font-editorial-serif),Georgia,serif] text-[1.12em] font-medium leading-[1.1] tracking-[-.035em] -rotate-6">modern</em> state of mind.</h2>
        <p>“Aabru” means honour and dignity. We weave that spirit into thoughtfully crafted pieces for every day and every celebration.</p>
      </div>
      <figure className="w-full max-w-[1160px] m-0" data-reveal="100">
        <div className="relative grid grid-cols-5 gap-[clamp(4px,_.7vw,_10px)]" role="img" aria-label="AABRU spelled out in a collage of our panjabi and modest fashion collections">
          <svg className="absolute" width="0" height="0" aria-hidden="true" focusable="false">
            <defs>
              <clipPath id="aabru-photo-a" clipPathUnits="objectBoundingBox">
                <path transform="scale(0.004854369 0.003333333)" fillRule="evenodd" clipRule="evenodd" d="M0 300V106C0 38 39 0 103 0S206 38 206 106V300H132V220H74V300ZM74 151H132V105C132 81 122 68 103 68S74 81 74 105Z" />
              </clipPath>
              <clipPath id="aabru-photo-b" clipPathUnits="objectBoundingBox">
                <path transform="scale(0.004854369 0.003333333)" fillRule="evenodd" clipRule="evenodd" d="M0 0H105C167 0 200 29 200 80C200 111 186 132 164 145C191 157 206 181 206 215C206 270 170 300 107 300H0ZM73 62V119H99C119 119 130 109 130 90S119 62 99 62ZM73 178V237H103C125 237 136 227 136 208S125 178 103 178Z" />
              </clipPath>
              <clipPath id="aabru-photo-r" clipPathUnits="objectBoundingBox">
                <path transform="scale(0.004854369 0.003333333)" fillRule="evenodd" clipRule="evenodd" d="M0 300V0H102C168 0 203 35 203 99C203 139 186 168 157 183L206 300H125L88 198H74V300ZM74 65V134H98C119 134 130 122 130 100S119 65 98 65Z" />
              </clipPath>
              <clipPath id="aabru-photo-u" clipPathUnits="objectBoundingBox">
                <path transform="scale(0.004854369 0.003333333)" d="M0 0H74V194C74 220 83 233 103 233S132 220 132 194V0H206V196C206 264 169 300 103 300S0 264 0 196Z" />
              </clipPath>
            </defs>
          </svg>
          {letters.map(({ letter, photos }, index) => <div key={index} className="grid grid-cols-2 gap-[2px] [aspect-ratio:206/300] bg-[var(--a-surface)] [@media(hover:hover)]:[&:hover_img]:[transform:scale(1.06)] max-[768px]:gap-[1px] [&[data-letter=a]]:[clip-path:url(#aabru-photo-a)] [&[data-letter=b]]:[clip-path:url(#aabru-photo-b)] [&[data-letter=r]]:[clip-path:url(#aabru-photo-r)] [&[data-letter=u]]:[clip-path:url(#aabru-photo-u)] motion-reduce:[&:hover_img]:transform-none" data-letter={letter} aria-hidden="true">
            {photos.map(photo => <div className="relative min-w-0 overflow-hidden bg-[var(--a-light)] [&_img]:object-cover [&_img]:object-top [&_img]:[transition:transform_.8s_cubic-bezier(.22,_1,_.36,_1)] motion-reduce:[&_img]:transition-none" key={photo}>
              <Image src={`/aabru/images/${photo}`} alt="" fill sizes="(max-width: 767px) 28vw, (max-width: 1199px) 27vw, 340px" />
            </div>)}
          </div>)}
        </div>
        <figcaption className="flex items-center justify-between gap-4 mt-6 pt-5 [border-top:1px_solid_var(--a-border)] text-[14px] [&_>_span]:text-[var(--a-text)] max-[768px]:flex-col max-[768px]:gap-2 max-[768px]:mt-[18px] max-[768px]:pt-4 max-[768px]:text-center">
          <span>Rooted in faith. Worn with confidence.</span>
          <Link className="[padding-block:4px] text-[var(--a-brand)] font-semibold underline [text-underline-offset:5px] [text-decoration-thickness:1px] [&:hover]:text-[var(--a-brand-dark)]" href="/ecommerce/about">Discover our story</Link>
        </figcaption>
      </figure>
    </div>
  </section>;
}

export default async function Home() {
  const [categories, banners, newArrivals, bestSellers, reviews] = await Promise.all([
    getCentroCategories().catch(() => [] as CentroCategory[]),
    getAabruBanners(),
    getAabruNewArrivals().catch(() => [] as AabruProduct[]),
    getAabruBestSellers().catch(() => [] as AabruProduct[]),
    getAabruReviews().catch(() => []),
  ]);
  const roots = categories.filter(category => category.parentId === null && category.showInHeader);
  const featuredCategories = (roots.length >= 5 ? roots : [...roots, ...categories.filter(category => !roots.includes(category))]).slice(0, 5);

  return <HomeMotion>
    <main className="aabru-home">
      {banners.hero.length ? <><h1 className="sr-only">Aabru — modern Islamic fashion</h1><BannerSlider banners={banners.hero} variant="hero" /></> : <HeroFallback />}

      <CategoryBento categories={featuredCategories} />

      <ProductSection id="aabru-new-title" variant="new" eyebrow="Just landed" title={<>New <em>arrivals</em></>} href="/ecommerce/products?sort=newest" linkLabel="View all new" products={newArrivals} badge="New" />

      {banners.carousel.length ? <div className="aabru-container aabru-section-tight"><BannerSlider banners={banners.carousel} variant="strip" interval={4500} /></div> : null}

      <ProductSection id="aabru-best-title" variant="best" eyebrow="Loved by our community" title={<>Best <em>sellers</em></>} href="/ecommerce/products?sort=popular" linkLabel="Shop best sellers" products={bestSellers} />

      {banners.promotion ? <PromotionMedia banner={banners.promotion} /> : null}

      {reviews.length ? <section className="aabru-section aabru-reviews" aria-labelledby="aabru-reviews-title">
        <div className="aabru-container"><SectionHeading id="aabru-reviews-title" eyebrow="Customer love" title={<>Words from our <em>community</em></>} /></div>
        <ReviewMarquee reviews={reviews} />
      </section> : null}

      <AboutSection />
    </main>
  </HomeMotion>;
}
