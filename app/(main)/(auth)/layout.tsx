import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Heart, ShieldCheck, Truck } from "lucide-react";
import { EditorialFrame } from "@/components/ecommarce/fashion/EditorialFrame";
import "./auth.css";

export const metadata: Metadata = { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } };

const BENEFITS = [
  { icon: Heart, text: "Save your favourite pieces" },
  { icon: Truck, text: "Track every order in one place" },
  { icon: ShieldCheck, text: "Faster, secure checkout" },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <EditorialFrame>
    <div className="aabru-auth">
      <aside className="aabru-auth-story" aria-label="Why create an Aabru account">
        <img src="/aabru/banners/hero-women-mobile.png" alt="" aria-hidden="true" />
        <div className="aabru-auth-story-copy">
          <span className="aabru-auth-kicker">The Aabru account</span>
          <h1>Honour, woven into <em>every visit.</em></h1>
          <p>Your wishlist, your orders and your details, kept together in one graceful place.</p>
          <ul>{BENEFITS.map(item => <li key={item.text}><span><item.icon size={16} aria-hidden="true" /></span>{item.text}</li>)}</ul>
        </div>
        <Link href="/" className="aabru-auth-back"><ArrowLeft size={14} aria-hidden="true" />Back to the store</Link>
      </aside>
      <main className="aabru-auth-main">
        <div className="aabru-auth-content">
          {children}
          <p className="aabru-auth-legal">By continuing, you agree to our <Link href="/ecommerce/terms">Terms &amp; Conditions</Link> and <Link href="/ecommerce/privacy">Privacy Policy</Link>.</p>
        </div>
      </main>
    </div>
  </EditorialFrame>;
}
