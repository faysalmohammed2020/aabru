"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronRight, Heart, Minus, Phone, Plus, RefreshCcw, Share2, ShieldCheck, ShoppingBag, Star, Truck } from "lucide-react";
import { useCart } from "@/components/ecommarce/CartContext";
import { useStorefrontSettings } from "@/providers/storefront-settings-provider";
import type { ProductPurchaseData } from "@/lib/product-purchase";
import ProductViewTracker from "@/components/analytics/ProductViewTracker";
import { toGA4Item } from "@/lib/analytics/ecommerce";
import { AabruGallery } from "./AabruGallery";
import { useWishlistToggle } from "./useWishlistToggle";

const LOW_STOCK = 5;

function optionsOf(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([key, entry]) => key !== "__meta" && typeof entry === "string")) as Record<string, string>;
}

const isSizeKey = (key: string) => /size/i.test(key);

export function AabruProductDetail({ product, productHref, category, styleCode, shortDescription, soldCount, contactNumber, description, specifications }: {
  product: ProductPurchaseData;
  productHref: string;
  category: { name: string; href: string };
  styleCode?: string | null;
  shortDescription?: string | null;
  soldCount?: number;
  contactNumber?: string | null;
  description: React.ReactNode;
  specifications: Array<{ label: string; value: string }>;
}) {
  const { addToCart, getQuantityByProductId, cartHydrated } = useCart();
  const { formatCurrency } = useStorefrontSettings();
  const router = useRouter();
  const wishlist = useWishlistToggle(product.id, productHref);
  const ctaRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const variants = useMemo(() => product.variants.filter(variant => variant.active), [product.variants]);
  const available = (variant: (typeof variants)[number]) => Math.max(0, variant.stock - getQuantityByProductId(product.id, variant.id));

  // Option groups (e.g. Color, Size), with sizes always last so the decision order reads naturally.
  const groups = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const variant of variants) for (const [key, value] of Object.entries(optionsOf(variant.options))) {
      const values = map.get(key) ?? [];
      if (!values.includes(value)) values.push(value);
      map.set(key, values);
    }
    return [...map].sort(([a], [b]) => Number(isSizeKey(a)) - Number(isSizeKey(b)));
  }, [variants]);

  // Pre-select any option with a single value (a product page is usually one colour).
  const [selection, setSelection] = useState<Record<string, string>>(() => Object.fromEntries(groups.filter(([, values]) => values.length === 1).map(([key, values]) => [key, values[0]])));

  const complete = groups.every(([key]) => Boolean(selection[key]));
  const variant = complete ? variants.find(item => Object.entries(selection).every(([key, value]) => optionsOf(item.options)[key] === value)) : undefined;
  const stock = variant ? available(variant) : 0;
  const totalStock = variants.reduce((sum, item) => sum + available(item), 0);
  const price = variant?.price ?? product.basePrice;
  const originalPrice = product.originalPrice && product.originalPrice > price ? product.originalPrice : null;
  const discount = originalPrice ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;
  const canBuy = Boolean(cartHydrated && variant && stock > 0 && quantity <= stock);
  const images = [...new Set([product.image, ...product.gallery].filter((image): image is string => Boolean(image)))];

  /** A value is selectable when some in-stock variant carries it alongside the other current choices. */
  const isValueAvailable = (key: string, value: string) => variants.some(item => {
    const options = optionsOf(item.options);
    if (options[key] !== value || available(item) < 1) return false;
    return Object.entries(selection).every(([otherKey, otherValue]) => otherKey === key || options[otherKey] === otherValue);
  });

  useEffect(() => { if (variant && quantity > Math.max(1, stock)) setQuantity(Math.max(1, Math.min(stock, 99))); }, [variant, stock, quantity]);

  // Show the compact mobile purchase bar once the main buttons scroll out of view.
  useEffect(() => {
    const node = ctaRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const missing = groups.find(([key]) => !selection[key])?.[0];
  const add = async (checkout: boolean) => {
    if (!variant) { setMessage(missing ? `Please select a ${missing.toLowerCase()}.` : "Please choose your options."); return; }
    if (!canBuy || busy) return;
    setBusy(true); setMessage("");
    try {
      const added = await addToCart(product.id, quantity, variant.id);
      if (!added) { setMessage("Unable to add this piece. Check availability and try again."); return; }
      if (checkout) { router.push("/ecommerce/checkout"); return; }
      toast.success("Added to your bag", { description: `${product.name}${Object.keys(selection).length ? ` · ${Object.values(selection).join(" / ")}` : ""}`, action: { label: "Checkout", onClick: () => router.push("/ecommerce/checkout") } });
    } catch { setMessage("Unable to add this piece. Please try again."); }
    finally { setBusy(false); }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    } catch { /* share sheet dismissed */ }
  };

  const ctaLabel = !cartHydrated ? "Loading…" : busy ? "Adding…" : totalStock < 1 ? "Sold out" : variant && stock < 1 ? "Out of stock" : "Add to bag";
  const visibleStock = variant ? stock : complete ? 0 : totalStock;
  const stockLabel = `${visibleStock} ${visibleStock === 1 ? "piece" : "pieces"}`;
  const stockNote = visibleStock < 1
    ? { tone: "out", text: "Out of stock" }
    : !variant
      ? { tone: "ok", text: `${stockLabel} available across all options` }
      : visibleStock <= LOW_STOCK
        ? { tone: "low", text: `Only ${stockLabel} left` }
        : { tone: "ok", text: `In stock: ${stockLabel} available` };

  return <section className="aabru-pdp">
    <ProductViewTracker currency={product.currency} item={toGA4Item({ id: product.id, name: product.name, price, categoryName: category.name, variantId: variant?.id })} />
    <div className="aabru-container">
      <nav className="aabru-breadcrumb aabru-pdp-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><ChevronRight size={13} aria-hidden="true" />
        <Link href="/ecommerce/products">Shop</Link><ChevronRight size={13} aria-hidden="true" />
        <Link href={category.href}>{category.name}</Link><ChevronRight size={13} aria-hidden="true" />
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="aabru-pdp-grid">
        <AabruGallery images={images} name={product.name} badge={discount ? <span className="aabru-chip aabru-chip-brand">-{discount}%</span> : totalStock < 1 ? <span className="aabru-chip aabru-chip-dark">Sold out</span> : null} />

        <div className="aabru-pdp-info">
          <div className="aabru-pdp-top">
            <Link href={category.href} className="aabru-eyebrow">{category.name}</Link>
            <div className="aabru-pdp-tools">
              <button type="button" className="aabru-icon-btn" aria-label="Share this product" onClick={() => void share()}><Share2 size={18} /></button>
            </div>
          </div>
          <h1>{product.name}</h1>

          <div className="aabru-pdp-meta">
            {product.ratingCount ? <a href="#reviews" className="aabru-pdp-rating" aria-label={`Rated ${product.ratingAvg.toFixed(1)} out of 5 from ${product.ratingCount} reviews`}>
              <span className="aabru-pdp-stars" aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <Star key={n} size={14} fill={n <= Math.round(product.ratingAvg) ? "currentColor" : "none"} />)}</span>
              {product.ratingAvg.toFixed(1)} <span>({product.ratingCount} {product.ratingCount === 1 ? "review" : "reviews"})</span>
            </a> : <a href="#reviews" className="aabru-pdp-rating aabru-pdp-rating-empty">Be the first to review</a>}
            {soldCount && soldCount >= 10 ? <span className="aabru-pdp-sold">{soldCount}+ sold</span> : null}
          </div>

          <div className="aabru-pdp-price">
            <strong>{formatCurrency(price)}</strong>
            {originalPrice ? <><del>{formatCurrency(originalPrice)}</del><span className="aabru-pdp-save">Save {formatCurrency(originalPrice - price)}</span></> : null}
          </div>
          <p className="aabru-pdp-tax">Cash on delivery available across Bangladesh</p>

          {shortDescription ? <p className="aabru-pdp-lede">{shortDescription}</p> : null}

          {groups.map(([key, values]) => {
            const size = isSizeKey(key);
            return <fieldset key={key} className="aabru-pdp-option" data-kind={size ? "size" : "choice"}>
              <legend><span>{key}</span>{selection[key] ? <b>{selection[key]}</b> : <em>Select</em>}</legend>
              <div>{values.map(value => {
                const ok = isValueAvailable(key, value);
                return <button key={value} type="button" aria-pressed={selection[key] === value} data-unavailable={!ok} aria-label={ok ? `${key} ${value}` : `${key} ${value}, out of stock`} onClick={() => { setSelection(previous => ({ ...previous, [key]: value })); setMessage(""); }}>{value}</button>;
              })}</div>
            </fieldset>;
          })}

          <p className="aabru-pdp-stock" data-tone={stockNote.tone} role="status" aria-live="polite" aria-atomic="true"><span aria-hidden="true" />{stockNote.text}</p>

          <div className="aabru-pdp-cta" ref={ctaRef}>
            <div className="aabru-pdp-qty" role="group" aria-label="Quantity">
              <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(value => Math.max(1, value - 1))}><Minus size={15} /></button>
              <span aria-live="polite">{quantity}</span>
              <button type="button" aria-label="Increase quantity" disabled={!variant || quantity >= Math.min(stock, 99)} onClick={() => setQuantity(value => Math.min(stock, 99, value + 1))}><Plus size={15} /></button>
            </div>
            <button type="button" className="aabru-btn aabru-btn-primary aabru-pdp-add" disabled={busy || !cartHydrated || totalStock < 1 || Boolean(variant && stock < 1)} onClick={() => void add(false)}><ShoppingBag size={18} /> {ctaLabel}</button>
            <button type="button" className="aabru-pdp-fav" aria-label={wishlist.liked ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={wishlist.liked} data-active={wishlist.liked} disabled={wishlist.busy} onClick={() => void wishlist.toggle()}><Heart size={20} fill={wishlist.liked ? "currentColor" : "none"} /></button>
            <button type="button" className="aabru-btn aabru-pdp-buy" disabled={busy || !cartHydrated || totalStock < 1 || Boolean(variant && stock < 1)} onClick={() => void add(true)}>Buy it now</button>
          </div>
          <p className="aabru-pdp-message" role="status" aria-live="polite">{message}</p>

          <ul className="aabru-pdp-perks">
            <li><Truck size={20} aria-hidden="true" /><span><b>Free delivery</b>On orders over ৳3,000</span></li>
            <li><RefreshCcw size={20} aria-hidden="true" /><span><b>7-day exchange</b>Easy, on unworn pieces</span></li>
            <li><ShieldCheck size={20} aria-hidden="true" /><span><b>Cash on delivery</b>Pay when it arrives</span></li>
          </ul>

          <div className="aabru-pdp-accordion">
            <details open><summary>Details &amp; care</summary><div className="aabru-pdp-rich">{description}</div></details>
            {specifications.length ? <details><summary>Product information</summary>
              <dl className="aabru-pdp-specs">{specifications.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>
            </details> : null}
            <details><summary>Delivery &amp; exchange</summary><div className="aabru-pdp-rich">
              <p>Free delivery on orders over ৳3,000 across Bangladesh, with cash on delivery available.</p>
              <p>Not the right fit? Exchange unworn pieces with tags within 7 days. <Link href="/ecommerce/shipping">Delivery information</Link> · <Link href="/ecommerce/returns">Returns policy</Link></p>
            </div></details>
          </div>

          {contactNumber || styleCode ? <div className="aabru-pdp-help">
            {contactNumber ? <a href={`tel:${contactNumber.replace(/\s+/g, "")}`}><Phone size={15} aria-hidden="true" /> Need help with sizing? <b>{contactNumber}</b></a> : <span />}
            {styleCode ? <span>Style {styleCode}</span> : null}
          </div> : null}
        </div>
      </div>
    </div>

    <div className="aabru-pdp-bar" data-visible={showBar} aria-hidden={!showBar}>
      {images[0] ? <img src={images[0]} alt="" /> : null}
      <div><span>{product.name}</span><strong>{formatCurrency(price)}</strong></div>
      <button type="button" className="aabru-btn aabru-btn-primary" tabIndex={showBar ? 0 : -1} disabled={busy || !cartHydrated || totalStock < 1} onClick={() => { if (!variant) ctaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); void add(false); }}>{variant ? ctaLabel : "Select size"}</button>
    </div>
  </section>;
}
