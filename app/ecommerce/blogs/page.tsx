import { getPublicBlogIndex } from "@/lib/storefront-blogs";
import { serializeJsonLd } from "@/lib/seo";
import type { Metadata } from "next";
import AllBlogs from "@/components/admin/blog/AllBlogs";
import { AabruPageHero } from "@/components/ecommarce/fashion/aabru/InfoPage";
import {
  getSiteSettingsForSeo,
  getSiteUrl,
  toAbsoluteUrl,
} from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettingsForSeo();
  return {
    title: "Journal",
    description:
      "Read practical guides, product explainers, buying advice and store updates from " +
      settings.siteTitle +
      ".",
    keywords: [...settings.defaultSeoKeywords, "buying guides", "product advice"],
    alternates: { canonical: "/ecommerce/blogs" },
    openGraph: {
      type: "website",
      title: `Journal | ${settings.siteTitle}`,
      description:
        "Practical buying advice, product explainers and store updates.",
      url: "/ecommerce/blogs",
      siteName: settings.siteTitle,
      images: [{ url: toAbsoluteUrl(settings.logo), alt: settings.siteTitle }],
    },
  };
}

export default async function BlogsPage() {
  const [settings, siteUrl] = await Promise.all([
    getSiteSettingsForSeo(),
    Promise.resolve(getSiteUrl()),
  ]);

  const { blogs: initialBlogs, count } = await getPublicBlogIndex();
  const blogJsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${siteUrl}/ecommerce/blogs#blog`,
    name: `${settings.siteTitle} Blog`,
    description:
      "Product guides, explainers, buying advice and store updates.",
    url: `${siteUrl}/ecommerce/blogs`,
    inLanguage: [settings.locale],
    publisher: {
      "@type": "Organization",
      name: settings.siteTitle,
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        url: toAbsoluteUrl(settings.logo),
      },
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: "Store blog",
        item: `${siteUrl}/ecommerce/blogs`,
      },
    ],
  };

  return (
    <main className="aabru-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(blogJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <AabruPageHero
        crumb="Blog"
        eyebrow="The Aabru journal"
        title={<>Stories, style &amp; <em>inspiration.</em></>}
        intro="Styling notes, festive edits, fabric care and news from the world of Aabru."
      />
      <div className="aabru-container aabru-page-blog">
        <AllBlogs initialBlogs={initialBlogs} initialTotalPages={Math.max(1, Math.ceil(count / 10))} />
      </div>
    </main>
  );
}
