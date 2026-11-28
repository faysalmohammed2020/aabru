"use client";

import Link from "next/link";
import Image from "next/image";
import { Heart, Star } from "lucide-react";
import { useStorefrontSettings } from "@/providers/storefront-settings-provider";
import { useWishlistToggle } from "./useWishlistToggle";

export type AabruCardProduct = {
  id: number | string;
  name: string;
  slug?: string;
  href?: string;
  image?: string | null;
  images?: string[];
  price: number;
  originalPrice?: number | null;
  ratingAvg?: number;
  ratingCount?: number;
  stock?: number;
  soldCount?: number;
};

const isRemote = (src: string) => !src.startsWith("/") || src.startsWith("//");

export function AabruProductCard({ product, badge, priority = false }: { product: AabruCardProduct; badge?: string; priority?: boolean }) {
  const { formatCurrency } = useStorefrontSettings();
  const href = product.href || `/ecommerce/products/${product.slug || product.id}`;
  const discount = product.originalPrice && product.originalPrice > product.price ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100) : 0;
  const soldOut = product.stock === 0;
  const image = product.image || "/placeholder.svg";
  const hover = product.images?.find(src => src && src !== product.image);

  const { liked, busy, toggle: toggleWishlist } = useWishlistToggle(product.id, href);

  return <article className="aabru-card" data-soldout={soldOut}>
    <div className="aabru-card-media">
      <Link href={href} aria-label={product.name} tabIndex={-1}>
        <Image src={image} alt={product.name} fill priority={priority} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw" unoptimized={isRemote(image)} />
        {hover ? <Image className="aabru-card-hover" src={hover} alt="" fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw" unoptimized={isRemote(hover)} /> : null}
      </Link>
      <div className="aabru-card-badges">
        {soldOut ? <span className="aabru-chip aabru-chip-dark">Sold out</span> : discount ? <span className="aabru-chip aabru-chip-brand">-{discount}%</span> : null}
        {badge && !soldOut ? <span className="aabru-chip">{badge}</span> : null}
      </div>
      <button type="button" className="aabru-card-fav" data-active={liked} disabled={busy} aria-label={liked ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={liked} onClick={() => void toggleWishlist()}>
        <Heart size={17} fill={liked ? "currentColor" : "none"} />
      </button>
    </div>
    <div className="aabru-card-body">
      <Link className="aabru-card-name" href={href}>{product.name}</Link>
      {product.ratingCount ? <div className="aabru-card-rating" aria-label={`Rated ${product.ratingAvg?.toFixed(1)} out of 5`}><Star size={12} fill="currentColor" aria-hidden="true" /> {product.ratingAvg?.toFixed(1)} <span>({product.ratingCount})</span></div> : null}
      <div className="aabru-card-price"><strong>{formatCurrency(product.price)}</strong>{discount ? <del>{formatCurrency(product.originalPrice!)}</del> : null}</div>
    </div>
  </article>;
}
