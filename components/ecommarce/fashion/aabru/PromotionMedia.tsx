import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { bannerMediaKind, type AabruBanner } from "@/lib/aabru-home";

/** PROMOTION banner: renders an image, a self-hosted video, or a YouTube/Vimeo embed. */
export function PromotionMedia({ banner }: { banner: AabruBanner }) {
  const media = bannerMediaKind(banner.image);
  const poster = banner.mobileImage && bannerMediaKind(banner.mobileImage).kind === "image" ? banner.mobileImage : undefined;
  return <section className="aabru-container aabru-section" aria-labelledby="aabru-promo-title">
    <div className="aabru-promo" data-kind={media.kind}>
      <div className="aabru-promo-media">
        {media.kind === "video" ? <video src={banner.image} poster={poster} autoPlay muted loop playsInline preload="metadata" aria-label={banner.title} />
          : media.kind === "embed" ? <iframe src={media.src} title={banner.title} loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          : <picture>{banner.mobileImage ? <source media="(max-width: 767px)" srcSet={banner.mobileImage} /> : null}<img src={banner.image} alt={banner.title} loading="lazy" /></picture>}
      </div>
      <div className="aabru-promo-copy">
        <span className="aabru-eyebrow aabru-eyebrow-light">{banner.subtitle || "Limited time"}</span>
        <h2 id="aabru-promo-title">{banner.title}</h2>
        {banner.description ? <p>{banner.description}</p> : null}
        {banner.buttonLink ? <Link className="aabru-btn aabru-btn-light" href={banner.buttonLink}>{banner.buttonText || "Shop the offer"} <ArrowRight size={16} /></Link> : null}
      </div>
    </div>
  </section>;
}
