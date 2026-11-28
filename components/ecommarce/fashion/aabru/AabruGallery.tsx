"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";

/**
 * Product gallery: scrolling thumbnail rail on the left + large stage with hover zoom on desktop,
 * swipeable scroll-snap carousel on touch screens, and a fullscreen lightbox.
 */
const isRemote = (src: string) => !src.startsWith("/") || src.startsWith("//");

export function AabruGallery({ images, name, badge }: { images: string[]; name: string; badge?: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const count = images.length;

  const go = (next: number) => {
    const target = (next + count) % count;
    setIndex(target);
    const track = trackRef.current;
    if (track) track.scrollTo({ left: track.clientWidth * target, behavior: "smooth" });
  };

  // Keep the active index in sync while the visitor swipes the carousel.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        setIndex(current => (current === next ? current : Math.min(Math.max(next, 0), count - 1)));
      });
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => { track.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [count]);

  useEffect(() => {
    const rail = thumbsRef.current;
    const thumb = rail?.children[index] as HTMLElement | undefined;
    if (!rail || !thumb) return;
    const vertical = rail.scrollHeight > rail.clientHeight;
    if (vertical) rail.scrollTo({ top: thumb.offsetTop - (rail.clientHeight - thumb.offsetHeight) / 2, behavior: "smooth" });
    else rail.scrollTo({ left: thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2, behavior: "smooth" });
  }, [index]);

  useEffect(() => {
    if (!lightbox) return;
    const dialog = dialogRef.current;
    const previous = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => { dialog?.close(); document.body.style.overflow = previous; };
  }, [lightbox]);

  if (!count) return <div className="aabru-gallery aabru-gallery-empty">Product images coming soon</div>;

  return <div className="aabru-gallery" data-single={count === 1}>

    {count > 1 ? <div className="aabru-gallery-thumbs" ref={thumbsRef} role="tablist" aria-label="Product images">
      {images.map((image, i) => <button key={image} type="button" role="tab" aria-selected={i === index} aria-label={`Show image ${i + 1} of ${count}`} onClick={() => go(i)}>
        <Image src={image} alt="" fill sizes="96px" unoptimized={isRemote(image)} />
      </button>)}
    </div> : null}

    <div className="aabru-gallery-stage">
      <div className="aabru-gallery-track" ref={trackRef}>
        {images.map((image, i) => <button
          key={image}
          type="button"
          className="aabru-gallery-slide"
          aria-label={`Open ${name}, image ${i + 1}, in full screen`}
          aria-hidden={i !== index}
          tabIndex={i === index ? 0 : -1}
          onClick={() => { setIndex(i); setLightbox(true); }}
          onPointerMove={event => {
            if (event.pointerType !== "mouse") return;
            const box = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty("--zx", `${((event.clientX - box.left) / box.width) * 100}%`);
            event.currentTarget.style.setProperty("--zy", `${((event.clientY - box.top) / box.height) * 100}%`);
          }}
        >
          <Image src={image} alt={`${name}, view ${i + 1}`} fill sizes="(max-width: 1023px) 100vw, 50vw" preload={i === 0} loading={i === 0 ? "eager" : "lazy"} unoptimized={isRemote(image)} />
        </button>)}
      </div>
      {badge ? <div className="aabru-gallery-badges">{badge}</div> : null}
      <span className="aabru-gallery-expand" aria-hidden="true"><Expand size={16} /></span>
      {count > 1 ? <>
        <button type="button" className="aabru-gallery-arrow aabru-gallery-prev" aria-label="Previous image" onClick={() => go(index - 1)}><ChevronLeft size={20} /></button>
        <button type="button" className="aabru-gallery-arrow aabru-gallery-next" aria-label="Next image" onClick={() => go(index + 1)}><ChevronRight size={20} /></button>
        <div className="aabru-gallery-dots" aria-hidden="true">{images.map((image, i) => <span key={image} data-active={i === index} />)}</div>
        <span className="aabru-gallery-count" aria-live="polite">{index + 1} / {count}</span>
      </> : null}
    </div>

    <dialog
      ref={dialogRef}
      className="aabru-lightbox"
      aria-label={`${name} image gallery`}
      onCancel={() => setLightbox(false)}
      onClick={event => { if (event.target === event.currentTarget) setLightbox(false); }}
      onKeyDown={event => {
        if (event.key === "ArrowRight") { event.preventDefault(); go(index + 1); }
        if (event.key === "ArrowLeft") { event.preventDefault(); go(index - 1); }
      }}
    >
      {lightbox ? <>
        <header><span>{name}</span><span>{index + 1} / {count}</span><button type="button" aria-label="Close image gallery" onClick={() => setLightbox(false)} autoFocus><X size={22} /></button></header>
        <div className="aabru-lightbox-stage">
          {count > 1 ? <button type="button" className="aabru-gallery-arrow aabru-gallery-prev" aria-label="Previous image" onClick={() => go(index - 1)}><ChevronLeft size={22} /></button> : null}
          <img src={images[index]} alt={`${name}, view ${index + 1} of ${count}`} />
          {count > 1 ? <button type="button" className="aabru-gallery-arrow aabru-gallery-next" aria-label="Next image" onClick={() => go(index + 1)}><ChevronRight size={22} /></button> : null}
        </div>
        {count > 1 ? <div className="aabru-lightbox-thumbs">{images.map((image, i) => <button key={image} type="button" aria-label={`View image ${i + 1}`} aria-pressed={i === index} onClick={() => go(i)}><img src={image} alt="" loading="lazy" /></button>)}</div> : null}
      </> : null}
    </dialog>
  </div>;
}
