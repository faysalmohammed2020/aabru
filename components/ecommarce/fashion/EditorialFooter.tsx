"use client";

import Link from "next/link";
import type { CentroCategory } from "@/lib/centro-navigation";
import { useState, type FormEvent } from "react";
import { Facebook, Instagram, Youtube, Twitter, Mail, MapPin, Phone, Truck, RefreshCcw, ShieldCheck, Headphones, ArrowRight } from "lucide-react";

const information = [
  { title: "Customer care", links: [["Shipping & delivery", "/ecommerce/shipping"], ["Returns & exchange", "/ecommerce/returns"], ["Track your order", "/track"], ["My account", "/ecommerce/user"], ["FAQ", "/ecommerce/faq"], ["Contact us", "/ecommerce/contact"]] },
  { title: "Aabru", links: [["About us", "/ecommerce/about"], ["Our story", "/ecommerce/history"], ["Blog", "/ecommerce/blogs"], ["Terms & conditions", "/ecommerce/terms"], ["Privacy policy", "/ecommerce/privacy"]] },
];
const icons = { Facebook, Instagram, YouTube: Youtube, X: Twitter };
const promises = [
  { icon: Truck, title: "Nationwide delivery", text: "Fast shipping across Bangladesh" },
  { icon: RefreshCcw, title: "Easy exchange", text: "7-day hassle-free exchange" },
  { icon: ShieldCheck, title: "Secure payment", text: "bKash, Nagad, cards & COD" },
  { icon: Headphones, title: "Here to help", text: "Friendly support, 7 days a week" },
];

export function EditorialFooter({ socials, categories, siteTitle = "Aabru", contactEmail, contactNumber, address, description }: { socials: Array<{ name: string; href: string }>; categories: CentroCategory[]; siteTitle?: string; contactEmail?: string | null; contactNumber?: string | null; address?: string | null; description?: string | null }) {
  const collections = categories.filter(category => category.parentId === null && (category.showInFooter || category.showInHeader)).slice(0, 8);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/newsletter/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      if (!response.ok) throw new Error("Please try again.");
      setMessage("Jazakallah khair — you're on the list."); setEmail("");
    } catch { setMessage("We couldn't subscribe you. Please try again shortly."); }
    finally { setBusy(false); }
  }
  return <footer className="aabru-footer">
    <div className="aabru-promises"><div className="aabru-container">{promises.map(item => <div key={item.title}><span><item.icon size={22} aria-hidden="true" /></span><p><strong>{item.title}</strong>{item.text}</p></div>)}</div></div>

    <div className="aabru-footer-stage">
    <div className="aabru-container aabru-footer-main">
      <section className="aabru-footer-brand">
        <img src="/aabru/logo-web.png" alt={siteTitle} width="150" height="50" />
        <p>{description || "Modern Islamic fashion crafted with modesty, comfort and grace — panjabi, jubba, thobe, borka and abaya for every day and every celebration."}</p>
        <ul className="aabru-footer-contact">
          {address ? <li><MapPin size={16} aria-hidden="true" /> {address}</li> : null}
          {contactNumber ? <li><Phone size={16} aria-hidden="true" /> <a href={`tel:${contactNumber.replace(/\s+/g, "")}`}>{contactNumber}</a></li> : null}
          {contactEmail ? <li><Mail size={16} aria-hidden="true" /> <a href={`mailto:${contactEmail}`}>{contactEmail}</a></li> : null}
        </ul>
        {socials.length ? <div className="aabru-footer-socials">{socials.map(social => { const SocialIcon = icons[social.name as keyof typeof icons]; return SocialIcon ? <a key={social.name} href={social.href} aria-label={social.name} target="_blank" rel="noreferrer"><SocialIcon size={17} /></a> : null; })}</div> : null}
      </section>

      <nav className="aabru-footer-columns" aria-label="Footer navigation">
        <div><h3>Shop</h3><Link href="/ecommerce/products?sort=newest">New arrivals</Link>{collections.map(category => <Link key={category.id} href={`/ecommerce/collections/${category.slug}`}>{category.name}</Link>)}</div>
        {information.map(column => <div key={column.title}><h3>{column.title}</h3>{column.links.map(([label, href]) => <Link key={label} href={href}>{label}</Link>)}</div>)}
      </nav>

      <section className="aabru-footer-newsletter" aria-labelledby="aabru-newsletter-title">
        <h3 id="aabru-newsletter-title">Join the Aabru circle</h3>
        <p>Be first to know about new collections, Eid edits and members-only offers.</p>
        <form onSubmit={subscribe}>
          <label className="sr-only" htmlFor="aabru-newsletter-email">Email address</label>
          <input id="aabru-newsletter-email" type="email" autoComplete="email" placeholder="Your email address" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} />
          <button type="submit" disabled={busy} aria-label="Subscribe">{busy ? "…" : <ArrowRight size={18} />}</button>
        </form>
        <p role="status" aria-live="polite" className="aabru-footer-status">{message}</p>
      </section>
    </div>
    {/* Full-width brand wordmark sitting behind the footer columns; stretched to the exact width via textLength. */}
    <svg className="aabru-footer-watermark" viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><linearGradient id="aabru-watermark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".15" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      <text x="0" y="210" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="url(#aabru-watermark-fill)">aabru</text>
    </svg>
    </div>
    <div className="aabru-footer-bottom">
      <div className="aabru-container">
        <span>© {new Date().getFullYear()} {siteTitle}. All rights reserved.</span>
        <div className="aabru-payments" aria-label="Accepted payment methods">{["bKash", "Nagad", "VISA", "Mastercard", "AMEX", "COD"].map(payment => <span key={payment}>{payment}</span>)}</div>
      </div>
    </div>
  </footer>;
}
