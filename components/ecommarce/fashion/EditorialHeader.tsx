"use client";

import Link from "next/link";
import Form from "next/form";
import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronRight, Heart, LogOut, Menu, Package, Phone, Search, ShoppingBag, UserRound, X, ArrowRight } from "lucide-react";
import type { CentroCategory } from "@/lib/centro-navigation";
import { useCart } from "@/components/ecommarce/CartContext";
import { useWishlist } from "@/components/ecommarce/WishlistContext";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { signOut, useSession } from "@/lib/auth-client";

export type MenuProduct = { id: number; slug: string; name: string; image: string | null };

const collection = (slug: string) => `/ecommerce/collections/${slug}`;
const ANNOUNCEMENTS = [
  "Free delivery on orders over ৳3,000 across Bangladesh",
  "New Eid collection — modest elegance for every occasion",
  "Easy 7-day exchange on all unworn pieces",
];
/** Desktop shows this many root categories before folding the rest into "More". */
const MAX_DESKTOP_CATEGORIES = 6;

/** Reads the query string inside its own Suspense boundary so the header itself stays prerenderable. */
function QueryWatcher({ onChange }: { onChange: (query: string) => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { onChange(query); }, [query, onChange]);
  return null;
}

export function EditorialHeader({ highlights, categories, contactNumber, siteTitle = "Aabru", onOpenBag }: { highlights: MenuProduct[]; categories: CentroCategory[]; contactEmail?: string | null; contactNumber?: string | null; siteTitle?: string; onOpenBag: () => void }) {
  const { cartCount } = useCart();
  const { wishlistCount } = useWishlist();
  const { data: session } = useSession();
  const pathname = usePathname();
  const [activeId, setActiveId] = useState<number | "more" | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [announcement, setAnnouncement] = useState(0);
  const [query, setQuery] = useState("");

  const visible = useMemo(() => categories.filter(item => item.showInHeader), [categories]);
  const roots = useMemo(() => visible.filter(item => item.parentId === null || !visible.some(parent => parent.id === item.parentId)), [visible]);
  const childrenOf = (id: number) => visible.filter(item => item.parentId === id);
  const primary = roots.slice(0, MAX_DESKTOP_CATEGORIES);
  const overflow = roots.slice(MAX_DESKTOP_CATEGORIES);

  const close = () => { setActiveId(null); setMobileOpen(false); setSearchOpen(false); };

  useEffect(() => { close(); }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setAnnouncement(value => (value + 1) % ANNOUNCEMENTS.length), 4500);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [mobileOpen]);

  const active = typeof activeId === "number" ? roots.find(item => item.id === activeId) : undefined;
  const activeChildren = active ? childrenOf(active.id) : [];
  const params = new URLSearchParams(query);
  const categoryKey = pathname.startsWith("/ecommerce/collections/")
    ? decodeURIComponent(pathname.split("/")[3] ?? "")
    : pathname === "/ecommerce/products" ? params.get("category") : null;
  // Resolve the current category (by slug or id, at any depth) to the header root it lives under.
  const currentRootId = useMemo(() => {
    if (!categoryKey) return null;
    const rootIds = new Set(roots.map(item => item.id));
    let node = categories.find(item => item.slug === categoryKey || String(item.id) === categoryKey);
    for (let depth = 0; node && depth < 10; depth++) {
      if (rootIds.has(node.id)) return node.id;
      node = node.parentId === null ? undefined : categories.find(item => item.id === node!.parentId);
    }
    return null;
  }, [categoryKey, categories, roots]);
  const isNewArrivals = pathname === "/ecommerce/products" && !categoryKey && params.get("sort") === "newest";
  const isRootCurrent = (id: number) => currentRootId === id;
  const overflowCurrent = overflow.some(item => isRootCurrent(item.id));

  return <div className="aabru-header-group" data-scrolled={scrolled} onKeyDown={event => { if (event.key === "Escape") close(); }}>
    <Suspense fallback={null}><QueryWatcher onChange={setQuery} /></Suspense>
    <div className="aabru-announcement" role="region" aria-label="Store announcements">
      <div className="aabru-container aabru-announcement-inner">
        <span className="aabru-announcement-side">{contactNumber ? <a href={`tel:${contactNumber.replace(/\s+/g, "")}`}><Phone size={12} aria-hidden="true" /> {contactNumber}</a> : null}</span>
        <p aria-live="polite"><span key={announcement} className="aabru-announcement-text">{ANNOUNCEMENTS[announcement]}</span></p>
        <span className="aabru-announcement-side aabru-announcement-links"><Link href="/track">Track order</Link><Link href="/ecommerce/contact">Help</Link></span>
      </div>
    </div>

    <header className="aabru-header" onMouseLeave={() => setActiveId(null)}>
      <div className="aabru-container aabru-header-row">
        <button className="aabru-icon-btn aabru-mobile-only" type="button" aria-label="Open navigation" aria-expanded={mobileOpen} onClick={() => { setMobileOpen(true); setSearchOpen(false); }}><Menu size={22} /></button>

        <Link href="/" className="aabru-logo" aria-label={`${siteTitle} home`} onClick={close}>
          <img src="/aabru/logo.png" alt={siteTitle} width="132" height="44" />
        </Link>

        <nav className="aabru-nav" aria-label="Main navigation">
          <Link className="aabru-nav-link aabru-nav-new" href="/ecommerce/products?sort=newest" aria-current={isNewArrivals ? "page" : undefined} onMouseEnter={() => setActiveId(null)} onClick={close}>New Arrivals</Link>
          {primary.map(category => {
            const hasChildren = childrenOf(category.id).length > 0;
            return <div key={category.id} className="aabru-nav-item" onMouseEnter={() => setActiveId(hasChildren ? category.id : null)}>
              <Link className="aabru-nav-link" href={collection(category.slug)} aria-current={isRootCurrent(category.id) ? "page" : undefined} aria-expanded={hasChildren ? activeId === category.id : undefined} onFocus={() => setActiveId(hasChildren ? category.id : null)} onClick={close}>
                {category.name}{hasChildren ? <ChevronDown size={13} aria-hidden="true" /> : null}
              </Link>
            </div>;
          })}
          {overflow.length ? <div className="aabru-nav-item" onMouseEnter={() => setActiveId("more")}>
            <button type="button" className="aabru-nav-link" aria-current={overflowCurrent ? "page" : undefined} aria-expanded={activeId === "more"} onClick={() => setActiveId(activeId === "more" ? null : "more")}>More <ChevronDown size={13} aria-hidden="true" /></button>
          </div> : null}
        </nav>

        <div className="aabru-actions">
          <button type="button" className="aabru-icon-btn" aria-label="Search products" aria-expanded={searchOpen} onClick={() => { setSearchOpen(!searchOpen); setActiveId(null); }}><Search size={20} /></button>
          <Link href="/ecommerce/wishlist" aria-label="Wishlist" className="aabru-icon-btn aabru-hide-xs" onClick={close}><Heart size={20} />{wishlistCount ? <span className="aabru-badge">{wishlistCount}</span> : null}</Link>
          {session?.user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="aabru-icon-btn aabru-hide-xs" aria-label="Account menu">
                  {session.user.image ? <img className="aabru-avatar" src={session.user.image} alt="" /> : <span className="aabru-avatar aabru-avatar-fallback" aria-hidden="true">{session.user.name?.trim().charAt(0).toUpperCase() || <UserRound size={16} />}</span>}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={12} className="z-[10001] w-52">
                <div className="px-2 py-1.5 text-xs text-muted-foreground truncate">{session.user.name || session.user.email}</div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link href="/ecommerce/user/profile" className="flex items-center gap-2"><UserRound size={16} /> My profile</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href="/ecommerce/user/orders" className="flex items-center gap-2"><Package size={16} /> My orders</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href="/ecommerce/wishlist" className="flex items-center gap-2"><Heart size={16} /> Wishlist</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => { void signOut({ callbackUrl: "/" }).catch(error => console.error("Error signing out:", error)); }}><LogOut size={16} /> Logout</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link href="/signin" className="aabru-icon-btn aabru-hide-xs" aria-label="Login to your account" onClick={close}><UserRound size={20} /></Link>
          )}
          <button type="button" className="aabru-icon-btn" aria-label={`Shopping bag, ${cartCount} items`} onClick={() => { close(); onOpenBag(); }}><ShoppingBag size={20} />{cartCount ? <span className="aabru-badge">{cartCount}</span> : null}</button>
        </div>
      </div>

      <div className="aabru-mega" data-open={Boolean(activeId)} inert={!activeId} aria-hidden={!activeId}>
        <div className="aabru-container aabru-mega-inner">
          {activeId === "more" ? <div className="aabru-mega-links aabru-mega-links-wide">
            <h3>More collections</h3>
            <div>{overflow.map(category => <Link key={category.id} href={collection(category.slug)} onClick={close}>{category.name}</Link>)}</div>
          </div> : active ? <>
            <div className="aabru-mega-links">
              <h3>{active.name}</h3>
              <div>{activeChildren.map(child => <Link key={child.id} href={collection(child.slug)} onClick={close}>{child.name}</Link>)}</div>
              <Link className="aabru-mega-all" href={collection(active.slug)} onClick={close}>Shop all {active.name} <ArrowRight size={14} /></Link>
            </div>
            <div className="aabru-mega-cards">
              {activeChildren.filter(child => child.image).slice(0, 2).map(child => <Link key={child.id} className="aabru-mega-card" href={collection(child.slug)} onClick={close}><img src={child.image!} alt="" loading="lazy" /><span>{child.name}</span></Link>)}
              {active.image ? <Link className="aabru-mega-card aabru-mega-card-lg" href={collection(active.slug)} onClick={close}><img src={active.image} alt="" loading="lazy" /><span>{active.name}<small>Discover the edit</small></span></Link> : null}
              {!active.image && highlights[0] ? <Link className="aabru-mega-card aabru-mega-card-lg" href={`/ecommerce/products/${highlights[0].slug}`} onClick={close}><img src={highlights[0].image || "/placeholder.svg"} alt="" loading="lazy" /><span>{highlights[0].name}<small>Trending now</small></span></Link> : null}
            </div>
          </> : null}
        </div>
      </div>

      {searchOpen ? <div className="aabru-search">
        <Form action="/ecommerce/products" className="aabru-container aabru-search-form" onSubmit={close}>
          <Search size={20} aria-hidden="true" />
          <label htmlFor="aabru-search" className="sr-only">Search products</label>
          <input autoFocus id="aabru-search" name="q" type="search" placeholder="Search panjabi, abaya, thobe, hijab…" required />
          <button type="submit" className="aabru-btn aabru-btn-primary">Search</button>
          <button type="button" className="aabru-icon-btn" aria-label="Close search" onClick={close}><X size={20} /></button>
        </Form>
      </div> : null}
    </header>

    <button type="button" className="aabru-shade" data-open={Boolean(activeId) || searchOpen} tabIndex={-1} aria-hidden="true" onClick={close} />

    <div className="aabru-drawer" data-open={mobileOpen} inert={!mobileOpen} aria-hidden={!mobileOpen}>
      <button type="button" className="aabru-drawer-backdrop" tabIndex={-1} aria-label="Close navigation" onClick={close} />
      <nav className="aabru-drawer-panel" aria-label="Mobile navigation">
        <div className="aabru-drawer-head">
          <img src="/aabru/logo.png" alt={siteTitle} width="110" height="36" />
          <button type="button" className="aabru-icon-btn" aria-label="Close navigation" onClick={close}><X size={22} /></button>
        </div>
        <Form action="/ecommerce/products" className="aabru-drawer-search" onSubmit={close}>
          <Search size={17} aria-hidden="true" /><input name="q" type="search" placeholder="Search products" aria-label="Search products" required />
        </Form>
        <div className="aabru-drawer-links">
          <Link className="aabru-drawer-new" href="/ecommerce/products?sort=newest" onClick={close}>New Arrivals <ArrowRight size={16} /></Link>
          {roots.map(category => {
            const kids = childrenOf(category.id);
            if (!kids.length) return <Link key={category.id} href={collection(category.slug)} onClick={close}>{category.name}<ChevronRight size={16} /></Link>;
            const open = mobileExpanded === category.id;
            return <div key={category.id} className="aabru-drawer-group" data-open={open}>
              <button type="button" aria-expanded={open} onClick={() => setMobileExpanded(open ? null : category.id)}>{category.name}<ChevronDown size={16} /></button>
              {open ? <div>
                <Link href={collection(category.slug)} onClick={close}>All {category.name}</Link>
                {kids.map(child => <Link key={child.id} href={collection(child.slug)} onClick={close}>{child.name}</Link>)}
              </div> : null}
            </div>;
          })}
          <Link href="/ecommerce/products" onClick={close}>Shop all<ChevronRight size={16} /></Link>
        </div>
        <div className="aabru-drawer-foot">
          {session?.user ? <Link href="/ecommerce/user/profile" onClick={close}><UserRound size={17} /> My account</Link> : <Link href="/signin" onClick={close}><UserRound size={17} /> Sign in / Register</Link>}
          <Link href="/ecommerce/wishlist" onClick={close}><Heart size={17} /> Wishlist</Link>
          <Link href="/ecommerce/user/orders" onClick={close}><Package size={17} /> My orders</Link>
          {contactNumber ? <a href={`tel:${contactNumber.replace(/\s+/g, "")}`}><Phone size={17} /> {contactNumber}</a> : null}
        </div>
      </nav>
    </div>
  </div>;
}
