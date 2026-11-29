"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import type { AabruBanner } from "@/lib/aabru-home";
import { ResponsivePicture } from "./ResponsivePicture";
import { cn as mergeTailwindClasses } from "@/lib/utils";
import type { CSSProperties } from "react";

type Variant = "hero" | "strip";

/**
 * Auto-advancing banner carousel used for the hero (HERO banners) and the
 * mid-page strip (BANNER1 + BANNER2). Pauses on hover/focus, supports swipe,
 * and respects prefers-reduced-motion.
 */
export function BannerSlider({ banners, variant, interval = 5500 }: { banners: AabruBanner[]; variant: Variant; interval?: number }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = banners.length;
  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => go(index + 1), interval);
    return () => window.clearTimeout(timer);
  }, [count, go, index, interval, paused]);

  if (!count) return null;

  return <section
    className={`aabru-slider aabru-slider-${variant}`}
    aria-roledescription="carousel"
    aria-label={variant === "hero" ? "Featured collections" : "Promotions"}
    onMouseEnter={() => setPaused(true)}
    onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)}
    onBlur={() => setPaused(false)}
    onTouchStart={event => { touchX.current = event.touches[0]?.clientX ?? null; }}
    onTouchEnd={event => {
      if (touchX.current === null) return;
      const delta = (event.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
      if (Math.abs(delta) > 40) go(index + (delta < 0 ? 1 : -1));
      touchX.current = null;
    }}
  >
    <div className={mergeTailwindClasses("aabru-slider-track", "[transform:var(--ui-transform)]")} style={{ "--ui-transform": `translate3d(${-index * 100}%,0,0)` } as CSSProperties}>
      {banners.map((banner, position) => {
        const hasCopy = Boolean(banner.subtitle || banner.description || banner.buttonText);
        const content = <>
          <ResponsivePicture src={banner.image} mobileSrc={banner.mobileImage} alt={banner.title} priority={position === 0 && variant === "hero"} />
          {hasCopy ? <div className="aabru-slide-copy">
            {banner.subtitle ? <span className="aabru-eyebrow aabru-eyebrow-light">{banner.subtitle}</span> : null}
            <h2>{banner.title}</h2>
            {banner.description ? <p>{banner.description}</p> : null}
            {banner.buttonText ? <span className="aabru-btn aabru-btn-light">{banner.buttonText} <ArrowRight size={16} /></span> : null}
          </div> : null}
        </>;
        return <div key={banner.id} className="aabru-slide" role="group" aria-roledescription="slide" aria-label={`${position + 1} of ${count}`} aria-hidden={position !== index} data-copy={hasCopy}>
          {banner.buttonLink ? <Link href={banner.buttonLink} tabIndex={position === index ? 0 : -1} aria-label={banner.buttonText || banner.title}>{content}</Link> : content}
        </div>;
      })}
    </div>
    {count > 1 ? <>
      <button type="button" className="aabru-slider-arrow aabru-slider-prev" aria-label="Previous slide" onClick={() => go(index - 1)}><ChevronLeft size={22} /></button>
      <button type="button" className="aabru-slider-arrow aabru-slider-next" aria-label="Next slide" onClick={() => go(index + 1)}><ChevronRight size={22} /></button>
      <div className="aabru-slider-dots">
        {banners.map((banner, position) => <button key={banner.id} type="button" aria-label={`Go to slide ${position + 1}`} aria-current={position === index} onClick={() => go(position)}><span className={position === index && !paused ? "[animation-duration:var(--ui-animation-duration)]" : undefined} style={{ "--ui-animation-duration": `${interval}ms` } as CSSProperties} /></button>)}
      </div>
    </> : null}
  </section>;
}
