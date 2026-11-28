import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Bookmark, ShieldCheck, ShoppingBag } from "lucide-react";
import { EditorialFrame } from "@/components/ecommarce/fashion/EditorialFrame";
import "./auth.css";

export const metadata: Metadata = { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <EditorialFrame><div className="boed-auth">
    <aside className="boed-auth-story">
      <div className="boed-auth-story-copy"><span className="boed-auth-eyebrow">YOUR WORLD, CONSIDERED</span><h1>A little more personal.<br />A little more you.</h1><p>Your favourites, your orders and your everyday essentials. Together in one considered space.</p><div className="boed-auth-benefits"><div><Bookmark size={17} />Keep your favourite pieces close</div><div><ShoppingBag size={17} />Follow every order, effortlessly</div><div><ShieldCheck size={17} />A secure place to call your own</div></div></div>
      <div className="boed-auth-story-bottom"><Link href="/"><ArrowLeft size={13} />Back to storefront</Link><span>AABRU</span></div>
    </aside>
    <main className="boed-auth-main"><div className="boed-auth-content">{children}<p className="boed-auth-legal">By continuing, you agree to our <Link href="/ecommerce/terms">Terms & Conditions</Link> and <Link href="/ecommerce/privacy">Privacy Policy</Link>.</p></div></main>
  </div></EditorialFrame>;
}
