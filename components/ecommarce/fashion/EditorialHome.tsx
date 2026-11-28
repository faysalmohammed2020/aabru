import Link from "next/link";
import { ArrowRight, ArrowUpRight, Sparkles, HeartHandshake, Scissors, Leaf } from "lucide-react";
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
  const values = [
    { icon: Scissors, title: "Crafted with care", text: "Premium fabrics, precise cuts and finishing you can feel." },
    { icon: HeartHandshake, title: "Modesty first", text: "Silhouettes designed around comfort, coverage and confidence." },
    { icon: Leaf, title: "Made to last", text: "Timeless pieces for Jummah, Eid and every day in between." },
  ];
  return <section className="aabru-section aabru-about" id="about" aria-labelledby="aabru-about-title">
    <div className="aabru-container aabru-about-inner">
      <div className="aabru-about-visual" data-reveal="" aria-hidden="true">
        <div className="aabru-about-arch"><img src="/aabru/logo-web.png" alt="" /></div>
        <div className="aabru-about-stat"><strong>Since day one</strong><span>Dressing families with grace</span></div>
      </div>
      <div className="aabru-about-copy" data-reveal="100">
        <span className="aabru-eyebrow"><Sparkles size={13} aria-hidden="true" /> About Aabru</span>
        <h2 id="aabru-about-title">Where faith meets <em>modern</em> style.</h2>
        <p>“Aabru” means honour and dignity — and that is what we stitch into every garment. From festive panjabis and flowing jubbas to everyday abayas and borkas, we design modest clothing that feels as good as it looks.</p>
        <ul className="aabru-values">{values.map(value => <li key={value.title}><span><value.icon size={20} aria-hidden="true" /></span><div><strong>{value.title}</strong><p>{value.text}</p></div></li>)}</ul>
        <Link className="aabru-btn aabru-btn-primary" href="/ecommerce/about">Our story <ArrowRight size={16} /></Link>
      </div>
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
