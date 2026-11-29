"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { EditorialHeader, type MenuProduct } from "./EditorialHeader";
import { EditorialFooter } from "./EditorialFooter";
import "./editorial.css";
import "./aabru.css";
import "./aabru-pdp.css";
import "./aabru-pages.css";
import type { CentroCategory } from "@/lib/centro-navigation";

const EditorialBag = dynamic(() => import("./EditorialBag").then(module => module.EditorialBag), { ssr: false });

export type StoreContact = { siteTitle?: string; contactEmail?: string | null; contactNumber?: string | null; address?: string | null; description?: string | null };

export function EditorialShell({ children, highlights = [], categories = [], socials = [], contact = {}, fontClassName = "" }: { children: ReactNode; highlights?: MenuProduct[]; categories?: CentroCategory[]; socials?: Array<{ name: string; href: string }>; contact?: StoreContact; fontClassName?: string }) {
  const [bagOpen, setBagOpen] = useState(false);
  return <div className={`editorial-store aabru-store ${fontClassName}`}>
    <a href="#store-content" className="editorial-skip">Skip to content</a>
    <EditorialHeader highlights={highlights} categories={categories} contactNumber={contact.contactNumber} siteTitle={contact.siteTitle} onOpenBag={() => setBagOpen(true)} />
    <div id="store-content">{children}</div>
    {bagOpen ? <EditorialBag open onClose={() => setBagOpen(false)} /> : null}
    <EditorialFooter socials={socials} categories={categories} {...contact} />
  </div>;
}
