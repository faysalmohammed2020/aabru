import { AabruProductDetail } from "@/components/ecommarce/fashion/aabru/AabruProductDetail";
import { AabruVoices } from "@/components/ecommarce/fashion/aabru/AabruVoices";
import { CrossCategoryTopSellers } from "@/components/ecommarce/fashion/CrossCategoryTopSellers";
import ServerRichText from "@/components/ecommarce/product-detail/ServerRichText";
import { cache, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import CatalogProductGrid from "@/components/ecommarce/catalog/CatalogProductGrid";
import ProductDetailTabs from "@/components/ecommarce/product-detail/ProductDetailTabs";
import ProductPurchasePanel from "@/components/ecommarce/product-detail/ProductPurchasePanel";
import ProductQuestions from "@/components/ecommarce/product-detail/DeferredProductQuestions";
import RelatedProductRail from "@/components/ecommarce/product-detail/RelatedProductRail";
import {
  getProductAvailableStock,
  toProductPurchaseData,
} from "@/lib/product-purchase";
import { getStorefrontProductDetail } from "@/lib/storefront-product-detail";
import {
  getSiteSettingsForSeo,
  getSiteUrl,
  stripHtml,
  toAbsoluteUrl,
  truncateText,
  serializeJsonLd,
} from "@/lib/seo";
import { getTranslations } from "next-intl/server";
import { getProductRecommendations } from "@/lib/storefront-recommendations";
import EditorialRelatedProducts from "@/components/ecommarce/fashion/EditorialRelatedProducts";
import { LoadingSurface, ProductGridSkeleton } from "@/components/ecommarce/StorefrontSkeleton";

type ProductPageProps = { params: Promise<{ id: string }> };
const getProduct = cache(getStorefrontProductDetail);

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id: rawId } = await params;
  const [product, settings] = await Promise.all([
    getProduct(rawId),
    getSiteSettingsForSeo(),
  ]);
  const t = await getTranslations("StorefrontProduct.page");
  if (!product) return { title: t("metadata.notFound") };
  const description = truncateText(
    stripHtml(product.shortDesc || product.description) ||
      t("metadata.buyOnline", { name: product.name }),
  );
  const canonical = `/ecommerce/products/${encodeURIComponent(product.slug)}`;
  const image = toAbsoluteUrl(product.image || "/placeholder.svg");

  return {
    title: { absolute: `${product.name} — ${settings.siteTitle}` },
    description,
    alternates: { canonical },
    openGraph: {
      title: product.name,
      description,
      url: canonical,
      type: "website",
      images: [{ url: image, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description,
      images: [image],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const t = await getTranslations("StorefrontProduct.page");
  const { id: rawId } = await params;
  const product = await getProduct(rawId);
  if (!product) notFound();
  const productHref = `/ecommerce/products/${encodeURIComponent(product.slug)}`;
  if (rawId !== product.slug) {
    permanentRedirect(productHref);
  }

  const relatedProducts = product.type === "PHYSICAL" ? [] : await getProductRecommendations(product);
  const hasRelatedProducts = relatedProducts.length > 0;
  const plainTextDescription = stripHtml(product.description);
  const dimensions =
    product.dimensions && typeof product.dimensions === "object"
      ? Object.entries(product.dimensions as Record<string, unknown>)
          .map(([key, value]) => `${key}: ${String(value)}`)
          .join(" · ")
      : "";
  const stock = getProductAvailableStock(product);
  const purchaseProduct = toProductPurchaseData(product);
  const categoryHref = `/ecommerce/products?category=${encodeURIComponent(product.category.slug)}`;
  const productInformation: Array<{ label: string; value: string }> = [
    { label: t("information.productId"), value: String(product.id) },
    { label: t("information.category"), value: product.category.name },
    ...(product.brand ? [{ label: t("information.brand"), value: product.brand.name }] : []),
    ...(product.bookMetadata?.writer
      ? [{ label: t("information.writer"), value: product.bookMetadata.writer.name }]
      : []),
    ...(product.bookMetadata?.publisher
      ? [{ label: t("information.publisher"), value: product.bookMetadata.publisher.name }]
      : []),
    { label: t("information.type"), value: t(`types.${product.type.toLowerCase()}` as any) },
    ...(product.weight ? [{ label: t("information.weight"), value: String(product.weight) }] : []),
    ...(dimensions ? [{ label: t("information.dimensions"), value: dimensions }] : []),
  ];
  const settings = await getSiteSettingsForSeo();
  const breadcrumbJsonLd = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { name: t("breadcrumb.home"), item: toAbsoluteUrl("/") },
      { name: t("breadcrumb.products"), item: toAbsoluteUrl("/ecommerce/products") },
      { name: product.category.name, item: toAbsoluteUrl(categoryHref) },
      { name: product.name, item: toAbsoluteUrl(productHref) },
    ].map((entry, index) => ({ "@type": "ListItem", position: index + 1, ...entry })),
  };
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${toAbsoluteUrl(productHref)}#product`,
    url: toAbsoluteUrl(productHref),
    name: product.name,
    image: [product.image, ...product.gallery]
      .filter(Boolean)
      .map((image) => toAbsoluteUrl(image)),
    description: truncateText(plainTextDescription, 500),
    sku: product.sku ?? String(product.id),
    brand: product.brand
      ? { "@type": "Brand", name: product.brand.name }
      : undefined,
    aggregateRating:
      product.ratingCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: product.ratingAvg,
            reviewCount: product.ratingCount,
          }
        : undefined,
    offers: {
      "@type": "Offer",
      seller: { "@type": "Organization", "@id": `${getSiteUrl()}#organization`, name: settings.siteTitle },
      url: `${getSiteUrl()}${productHref}`,
      priceCurrency: product.currency,
      price: product.basePrice,
      availability:
        stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  if (product.type === "PHYSICAL") return <main>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd) }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }} />
    <AabruProductDetail
      product={purchaseProduct}
      productHref={productHref}
      category={{ name: product.category.name, href: `/ecommerce/collections/${encodeURIComponent(product.category.slug)}` }}
      styleCode={product.model}
      shortDescription={product.shortDesc}
      soldCount={product.soldCount}
      contactNumber={settings.contactNumber}
      description={<ServerRichText content={product.description || product.shortDesc || ""} />}
      specifications={[
        ...(product.brand ? [{ label: t("information.brand"), value: product.brand.name }] : []),
        ...product.attributes.map(item => ({ label: item.attribute.name, value: item.value })),
        ...product.specificationGroups.flatMap(group => group.items.filter(item => item.value.trim()).map(item => ({ label: item.label, value: item.value }))),
        ...(product.warranty ? [{ label: "Exchange", value: product.warranty }] : []),
        ...(product.sku ? [{ label: "SKU", value: product.sku }] : []),
      ]}
    />
    <section id="reviews" className="aabru-section aabru-pdp-voices" aria-labelledby="pdp-voices-title">
      <div className="aabru-container">
        <div className="aabru-section-head"><div><span className="aabru-eyebrow">Customer voices</span><h2 id="pdp-voices-title">Reviews &amp; questions</h2></div></div>
        <AabruVoices productId={product.id} />
      </div>
    </section>
    <Suspense fallback={<LoadingSurface trackProgress={false}><div className="aabru-container aabru-section"><ProductGridSkeleton count={5} /></div></LoadingSurface>}><EditorialRelatedProducts product={product} /></Suspense>
    <Suspense fallback={null}><CrossCategoryTopSellers productId={product.id} categoryId={product.category.id} /></Suspense>
  </main>;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(productJsonLd),
        }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }} />
      <div className="container px-3 py-4 sm:px-6 lg:py-5">
        <nav className="mb-4 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground" aria-label={t("breadcrumb.label")}>
          <Link href="/" className="hover:text-primary">{t("breadcrumb.home")}</Link>
          <span aria-hidden="true">›</span>
          <Link href="/ecommerce/products" className="hover:text-primary">{t("breadcrumb.products")}</Link>
          <span aria-hidden="true">›</span>
          <Link href={categoryHref} className="hover:text-primary">
            {product.category.name}
          </Link>
          <span aria-hidden="true">›</span>
          <span className="max-w-72 truncate font-medium text-foreground">{product.name}</span>
        </nav>

        <div
          className={`grid items-start gap-4 ${
            hasRelatedProducts
              ? "xl:grid-cols-[286px_minmax(0,1fr)]"
              : "grid-cols-1"
          }`}
        >
          {hasRelatedProducts ? (
            <div className="hidden xl:sticky xl:top-[143px] xl:block xl:h-[calc(100dvh-159px)] xl:self-start">
              <RelatedProductRail
                products={relatedProducts}
                categoryHref={categoryHref}
              />
            </div>
          ) : null}

          <main className="min-w-0 space-y-4">
            <ProductPurchasePanel
              product={purchaseProduct}
              productHref={productHref}
              details={{
                brandName: product.brand?.name,
                categoryName: product.category.name,
                shortDescription: product.shortDesc,
                contactNumber: settings.contactNumber,
                contactEmail: settings.contactEmail,
                attributes: product.attributes,
              }}
            />

            <ProductDetailTabs
              productId={product.id}
              description={product.description || product.shortDesc || ""}
              descriptionContent={product.description || product.shortDesc ? <ServerRichText content={product.description || product.shortDesc || ""} /> : undefined}
              attributes={product.attributes}
              variantOptions={product.variantOptions}
              specificationGroups={product.specificationGroups}
              information={productInformation}
              reviewCount={product.ratingCount}
            />

            <section className="rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:p-6">
              <ProductQuestions productId={product.id} />
            </section>
          </main>
        </div>

        {hasRelatedProducts ? (
          <section className="mt-8 xl:mt-10">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">{t("recommendations.eyebrow")}</p><h2 className="mt-1.5 text-xl font-bold text-foreground">{t("recommendations.title")}</h2></div>
              <Link href={categoryHref} className="text-[12px] font-bold text-primary hover:underline">{t("recommendations.viewCategory")}</Link>
            </div>
            <CatalogProductGrid
              products={relatedProducts}
              itemListId="related_products"
              itemListName="Related products"
            />
          </section>
        ) : null}
      </div>
    </div>
  );
}
