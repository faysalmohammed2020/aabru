import { getImageProps } from "next/image";

const isLocal = (src: string) => src.startsWith("/") && !src.startsWith("//");

/**
 * Art-directed <picture> whose sources go through the Next.js image optimizer,
 * so multi-megabyte banner uploads are served as right-sized AVIF/WebP.
 * Remote URLs (not covered by images.remotePatterns) fall back to the original file.
 * Width/height only seed the srcset; CSS controls the rendered box. Quality 75 is the
 * Next 16 default allowlist value. No preload: with art direction it would fetch both crops.
 */
export function ResponsivePicture({ src, mobileSrc, alt, sizes = "100vw", priority = false, quality = 75 }: {
  src: string;
  mobileSrc?: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  quality?: number;
}) {
  const loading = priority ? "eager" : "lazy";
  const fetchPriority = priority ? "high" : undefined;
  const mobile = mobileSrc && mobileSrc !== src ? mobileSrc : null;

  if (!isLocal(src)) {
    return <picture>
      {mobile ? <source media="(max-width: 767px)" srcSet={mobile} /> : null}
      <img src={src} alt={alt} loading={loading} fetchPriority={fetchPriority} decoding="async" />
    </picture>;
  }

  const common = { alt, sizes, quality, width: 1920, height: 880 };
  const { props: desktop } = getImageProps({ ...common, src });
  const mobileProps = mobile && isLocal(mobile) ? getImageProps({ ...common, src: mobile, width: 960, height: 1200 }).props : null;
  // Next adds an inline style for its placeholder; CSS owns sizing here.
  const { style: _style, ...img } = desktop;

  return <picture>
    {mobile ? <source media="(max-width: 767px)" srcSet={mobileProps?.srcSet ?? mobile} sizes={mobileProps ? sizes : undefined} /> : null}
    <img {...img} alt={alt} loading={loading} fetchPriority={fetchPriority} />
  </picture>;
}
