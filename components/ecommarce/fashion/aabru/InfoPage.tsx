import Link from "next/link";
import type { ReactNode } from "react";
import { HelpCircle, Mail, PackageSearch, ShoppingBag } from "lucide-react";

/** Shared hero for Aabru information pages (policies, FAQ, track, story). */
export function AabruPageHero({ eyebrow, title, intro, crumb, meta, children }: {
  eyebrow: string;
  title: ReactNode;
  intro?: ReactNode;
  crumb: string;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return <section className="aabru-page-hero">
    <div className="aabru-container">
      <nav className="aabru-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{crumb}</span></nav>
      <span className="aabru-eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {intro ? <p>{intro}</p> : null}
      {meta ? <span className="aabru-page-meta">{meta}</span> : null}
      {children}
    </div>
    <span className="aabru-page-hero-mark" aria-hidden="true">aabru</span>
  </section>;
}

const helpLinks = [
  { href: "/ecommerce/contact", label: "Contact us", icon: Mail },
  { href: "/ecommerce/faq", label: "Read the FAQ", icon: HelpCircle },
  { href: "/track", label: "Track your order", icon: PackageSearch },
  { href: "/ecommerce/user/orders", label: "My orders", icon: ShoppingBag },
];

/** Brand call-to-action shown at the end of every information page. */
export function AabruHelpBand({ title = "Still have a question?", text = "Our customer care team is happy to help with sizing, orders, delivery and exchanges.", exclude }: { title?: string; text?: string; exclude?: string }) {
  return <section className="aabru-help-band" aria-labelledby="aabru-help-title">
    <div>
      <span className="aabru-eyebrow aabru-eyebrow-light">We're here for you</span>
      <h2 id="aabru-help-title">{title}</h2>
      <p>{text}</p>
    </div>
    <div className="aabru-help-links">
      {helpLinks.filter(link => link.href !== exclude).slice(0, 4).map(link => <Link key={link.href} href={link.href}><link.icon size={18} aria-hidden="true" /><span>{link.label}</span></Link>)}
    </div>
  </section>;
}
