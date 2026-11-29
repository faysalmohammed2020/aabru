"use client";

import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { AabruHelpBand, AabruPageHero } from "@/components/ecommarce/fashion/aabru/InfoPage";

type Entry = { id: string; question: string; answer: string; category: string };

/** Answers may come from the admin rich-text editor; show them as plain text. */
function plainText(value: string) {
  if (!/<[a-z][\s\S]*>/i.test(value)) return value;
  return value
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default function ManagedFAQ({ entries }: { entries: Entry[] }) {
  const t = useTranslations("StorefrontSupport.faq");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string>("all");
  const [open, setOpen] = useState<Set<string>>(() => new Set(entries[0] ? [entries[0].id] : []));

  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const entry of entries) {
      const key = entry.category?.trim() || t("title");
      map.set(key, [...(map.get(key) ?? []), { ...entry, answer: plainText(entry.answer) }]);
    }
    return [...map.entries()].map(([title, items]) => ({ title, items }));
  }, [entries, t]);

  const search = query.trim().toLocaleLowerCase();
  const visible = groups
    .filter(group => search || active === "all" || group.title === active)
    .map(group => ({
      ...group,
      items: search
        ? group.items.filter(item => item.question.toLocaleLowerCase().includes(search) || item.answer.toLocaleLowerCase().includes(search))
        : group.items,
    }))
    .filter(group => group.items.length);

  const toggle = (id: string) => setOpen(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <main className="aabru-page">
      <AabruPageHero crumb="FAQ" eyebrow="Help centre" title={<>Questions, <em>answered.</em></>} intro={t("subtitle")}>
        <div className="aabru-faq-search">
          <Search size={18} aria-hidden="true" />
          <label htmlFor="faq-search" className="sr-only">{t("searchLabel")}</label>
          <input id="faq-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("searchPlaceholder")} />
        </div>
      </AabruPageHero>

      <div className="aabru-container">
        <div className="aabru-page-body aabru-page-body-single">
          <div>
            {!search && groups.length > 1 ? (
              <div className="aabru-faq-tabs" role="group" aria-label="Filter by topic">
                <button type="button" aria-pressed={active === "all"} onClick={() => setActive("all")}>All<small>{entries.length}</small></button>
                {groups.map(group => <button key={group.title} type="button" aria-pressed={active === group.title} onClick={() => setActive(group.title)}>{group.title}<small>{group.items.length}</small></button>)}
              </div>
            ) : null}

            {visible.map(group => (
              <section key={group.title} className="aabru-faq-group" aria-label={group.title}>
                {groups.length > 1 ? <h2>{group.title}</h2> : null}
                <div className="aabru-faq-list">
                  {group.items.map(item => {
                    const isOpen = Boolean(search) || open.has(item.id);
                    return (
                      <div key={item.id} className="aabru-faq-item" data-open={isOpen}>
                        <button type="button" aria-expanded={isOpen} aria-controls={`${item.id}-answer`} onClick={() => toggle(item.id)}>
                          <span>{item.question}</span>
                          <span aria-hidden="true"><Plus size={16} /></span>
                        </button>
                        {isOpen ? <div id={`${item.id}-answer`} className="aabru-faq-answer">{item.answer}</div> : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}

            {!visible.length ? (
              <div className="aabru-page-empty">
                <Search size={28} aria-hidden="true" style={{ margin: "0 auto 10px" }} />
                <p style={{ margin: 0, fontWeight: 600, color: "var(--a-strong)" }}>{t("noResultsTitle")}</p>
                <p style={{ margin: "6px 0 18px" }}>{t("noResultsDescription")}</p>
                <button type="button" className="aabru-btn aabru-btn-ghost" onClick={() => { setQuery(""); setActive("all"); }}>{t("viewAll")}</button>
              </div>
            ) : null}
          </div>
        </div>

        <AabruHelpBand exclude="/ecommerce/faq" title={t("moreHelp")} />
      </div>
    </main>
  );
}
