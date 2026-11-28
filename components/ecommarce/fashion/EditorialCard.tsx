"use client";

import { AabruProductCard, type AabruCardProduct } from "./aabru/AabruProductCard";

export type EditorialProduct = AabruCardProduct;

/** Storefront product card; kept as a thin alias so every listing shares the Aabru card. */
export function ProductCard({ product }: { product: EditorialProduct }) {
  return <AabruProductCard product={product} />;
}
