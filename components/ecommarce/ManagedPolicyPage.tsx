import Link from "next/link";
import type { ReactNode } from "react";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, Clock, HelpCircle, Lock, MapPin, RefreshCcw, ScrollText, ShieldCheck, Truck, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { type PolicyKind } from "@/lib/policy-content";
import { DEFAULT_FAQ, POLICY_PAGE_COPY, type PolicyHighlightIcon } from "@/lib/aabru-policy-defaults";
import ManagedFAQ from "@/components/ecommarce/ManagedFAQ";
import ProductRichText from "@/components/ecommarce/product-detail/ProductRichText";
import { AabruHelpBand, AabruPageHero } from "@/components/ecommarce/fashion/aabru/InfoPage";
import { getSiteSettingsForSeo } from "@/lib/seo";

const highlightIcons: Record<PolicyHighlightIcon, typeof Truck> = {
  truck: Truck, clock: Clock, wallet: Wallet, refresh: RefreshCcw, shield: ShieldCheck,
  lock: Lock, scroll: ScrollText, help: HelpCircle, map: MapPin,
};

const paths: Partial<Record<PolicyKind, string>> = {
  shipping: "/ecommerce/shipping", returns: "/ecommerce/returns", terms: "/ecommerce/terms", privacy: "/ecommerce/privacy",
};

type Section = { id: string; title: string; href?: string | null; kicker?: string | null; date?: string | null; body: ReactNode };

export default async function ManagedPolicyPage({ kind }: { kind: PolicyKind }) {
  await connection();
  const [locale, settings] = await Promise.all([getLocale(), getSiteSettingsForSeo()]);
  const t = await getTranslations("ManagedPolicies");
  const title = kind === "sitemap" ? (await getTranslations("StorefrontShell.footer"))("links.sitemap")
    : (await getTranslations(`StorefrontSupport.${kind}`))("title");
  // Published entries from admin always win; Aabru's built-in copy fills in only when none exist.
  const records = await prisma.storePolicyContent.findMany({
    where: { kind, locale, isPublished: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  }).catch(() => []);

  if (kind === "faq") {
    const entries = records.length
      ? records.map(record => ({ id: record.id, question: record.title, answer: record.content, category: record.category }))
      : DEFAULT_FAQ;
    return <ManagedFAQ entries={entries} />;
  }

  const copy = POLICY_PAGE_COPY[kind];
  const useDefaults = !records.length && Boolean(copy);
  const updatedAt = records.reduce<Date | null>((latest, item) => !latest || item.updatedAt > latest ? item.updatedAt : latest, null);
  const formatDate = (date: Date, timeZone = settings.timezone) => new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone }).format(date);

  const sections: Section[] = useDefaults && copy
    ? copy.sections.map((section, index) => ({
      id: `section-${index + 1}`,
      title: section.title,
      body: <div className="aabru-page-prose" dangerouslySetInnerHTML={{ __html: section.html }} />,
    }))
    : records.map((record, index) => ({
      id: `section-${index + 1}`,
      title: record.title,
      href: kind === "sitemap" ? record.linkUrl : null,
      kicker: record.category,
      date: record.effectiveDate ? `${t("effective")} ${formatDate(record.effectiveDate, "UTC")}` : null,
      body: record.content ? <ProductRichText content={record.content} className="aabru-page-prose" /> : null,
    }));

  return (
    <main className="aabru-page">
      <AabruPageHero
        crumb={title}
        eyebrow={copy?.eyebrow ?? "Aabru"}
        title={title}
        intro={copy?.intro}
        meta={updatedAt ? <><CalendarDays size={14} aria-hidden="true" /> {t("updated")} {formatDate(updatedAt)}</> : null}
      />

      <div className="aabru-container">
        {useDefaults && copy?.highlights.length ? (
          <div className="aabru-page-highlights">
            {copy.highlights.map(item => {
              const Icon = highlightIcons[item.icon];
              return <div key={item.title} className="aabru-page-highlight"><span><Icon size={20} aria-hidden="true" /></span><div><strong>{item.title}</strong><p>{item.text}</p></div></div>;
            })}
          </div>
        ) : null}

        <div className={`aabru-page-body${sections.length < 3 ? " aabru-page-body-single" : ""}`}>
          {sections.length >= 3 ? (
            <nav className="aabru-page-toc" aria-label="On this page">
              <span>On this page</span>
              {sections.map((section, index) => <a key={section.id} href={`#${section.id}`}><small>{String(index + 1).padStart(2, "0")}</small>{section.title}</a>)}
            </nav>
          ) : null}

          <div className="aabru-page-sections">
            {!sections.length ? <p className="aabru-page-empty">{t("empty")}</p> : null}
            {sections.map((section, index) => (
              <article key={section.id} id={section.id} className="aabru-page-section">
                <header>
                  <span className="aabru-page-section-no" aria-hidden="true">{index + 1}</span>
                  <div>
                    {section.kicker ? <span className="aabru-page-section-kicker">{section.kicker}</span> : null}
                    <h2>{section.href ? <Link href={section.href}>{section.title}</Link> : section.title}</h2>
                    {section.date ? <p className="aabru-page-section-date">{section.date}</p> : null}
                  </div>
                </header>
                {section.body}
              </article>
            ))}
          </div>
        </div>

        <AabruHelpBand exclude={paths[kind]} />
      </div>
    </main>
  );
}
