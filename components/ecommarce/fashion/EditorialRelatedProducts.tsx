import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getProductRecommendations } from "@/lib/storefront-recommendations";
import type { StorefrontProductDetail } from "@/lib/storefront-product-detail";
import { ProductCard } from "./EditorialCard";

export default async function EditorialRelatedProducts({ product }: { product: Pick<StorefrontProductDetail, "id" | "category" | "brand"> }) {
  const products = await getProductRecommendations(product);
  if (!products.length) return null;
  return <section className="aabru-section aabru-pdp-related" aria-labelledby="related-products-title">
    <div className="aabru-container">
      <div className="aabru-section-head">
        <div><span className="aabru-eyebrow">Complete the look</span><h2 id="related-products-title">More from {product.category.name}</h2></div>
        <Link className="aabru-link" href={`/ecommerce/collections/${product.category.slug}`}>View all <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
      <div className="aabru-product-grid aabru-pdp-six">{products.slice(0, 6).map(item => <ProductCard key={item.id} product={item} />)}</div>
    </div>
  </section>;
}
