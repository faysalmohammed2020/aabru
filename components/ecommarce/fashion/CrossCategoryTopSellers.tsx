import { getCategoryTopSellers } from "@/lib/storefront-category-top-sellers";
import { ProductCard } from "./EditorialCard";

export async function CrossCategoryTopSellers({ productId, categoryId }: { productId: number; categoryId: number }) {
  const products = await getCategoryTopSellers(productId, categoryId);
  if (!products.length) return null;
  return <section className="aabru-section aabru-section-tinted aabru-pdp-picks" aria-labelledby="cross-category-products-title">
    <div className="aabru-container">
      <div className="aabru-section-head">
        <div><span className="aabru-eyebrow">Loved across Aabru</span><h2 id="cross-category-products-title">You may also like</h2></div>
      </div>
      <div className="aabru-product-grid aabru-pdp-six">{products.slice(0, 6).map(product => <div key={product.id} className="aabru-pdp-pick">
        <span className="aabru-pdp-pick-label">{product.category.name}</span>
        <ProductCard product={product} />
      </div>)}</div>
    </div>
  </section>;
}
