import type { Metadata } from "next";
import type { ReactNode } from "react";
import { EditorialFrame } from "@/components/ecommarce/fashion/EditorialFrame";

export const metadata: Metadata = { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } };

// Tracking pages share the storefront header and footer.
export default function Layout({ children }: { children: ReactNode }) {
  return <EditorialFrame>{children}</EditorialFrame>;
}
