"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Star, Eye } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { useWishlist } from "@/components/ecommarce/WishlistContext";
import { useStorefrontSettings } from "@/providers/storefront-settings-provider";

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
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const { formatCurrency } = useStorefrontSettings();
  const { status } = useSession();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const liked = isInWishlist(product.id);
  const href = product.href || `/ecommerce/products/${product.slug || product.id}`;
  const discount = product.originalPrice && product.originalPrice > product.price ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100) : 0;
  const soldOut = product.stock === 0;
  const image = product.image || "/placeholder.svg";
  const hover = product.images?.find(src => src && src !== product.image);

  const toggleWishlist = async () => {
    if (status !== "authenticated") { router.push(`/signin?callbackUrl=${encodeURIComponent(href)}`); return; }
    if (saving) return;
    setSaving(true);
    try {
      const response = await fetch(liked ? `/api/wishlist?productId=${product.id}` : "/api/wishlist", liked ? { method: "DELETE" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: product.id }) });
      if (!response.ok) throw new Error();
      if (liked) removeFromWishlist(product.id); else { addToWishlist(product.id); toast.success("Saved to your wishlist"); }
    } catch { toast.error("Unable to update your wishlist. Please try again."); }
    finally { setSaving(false); }
  };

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
      <button type="button" className="aabru-card-fav" data-active={liked} disabled={saving || status === "loading"} aria-label={liked ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={liked} onClick={() => void toggleWishlist()}>
        <Heart size={17} fill={liked ? "currentColor" : "none"} />
      </button>
      <Link className="aabru-card-cta" href={href}><Eye size={15} aria-hidden="true" /> Quick view</Link>
    </div>
    <div className="aabru-card-body">
      <Link className="aabru-card-name" href={href}>{product.name}</Link>
      {product.ratingCount ? <div className="aabru-card-rating" aria-label={`Rated ${product.ratingAvg?.toFixed(1)} out of 5`}><Star size={12} fill="currentColor" aria-hidden="true" /> {product.ratingAvg?.toFixed(1)} <span>({product.ratingCount})</span></div> : null}
      <div className="aabru-card-price"><strong>{formatCurrency(product.price)}</strong>{discount ? <del>{formatCurrency(product.originalPrice!)}</del> : null}</div>
    </div>
  </article>;
}
