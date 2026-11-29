"use client";

import { use, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { AabruHelpBand, AabruPageHero } from "@/components/ecommarce/fashion/aabru/InfoPage";
import { TrackJourney, TrackOrderForm, TrackSignInHint } from "@/components/ecommarce/fashion/aabru/TrackOrder";

type TrackData = {
  trackingNumber?: string | null;
  externalId?: string | null;
  status: string;
  courierStatus?: string | null;
  trackingUrl?: string | null;
  lastSyncedAt?: string | null;
  courier?: {
    name?: string;
    type?: string | null;
  } | null;
  order?: {
    id: number;
    name: string;
    phone_number: string;
  } | null;
};

type Props = {
  params: Promise<{ trackingNumber: string }>;
};

export default function TrackingPage({ params }: Props) {
  const t = useTranslations("StorefrontSupport.tracking");
  const locale = useLocale();
  const { trackingNumber } = use(params);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TrackData | null>(null);

  useEffect(() => {
    if (!trackingNumber) return;
    let active = true;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`/api/track/${trackingNumber}`, { cache: "no-store" });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(t("loadError"));
        }
        if (!active) return;
        setData(payload as TrackData);
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : t("loadError"));
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    const intervalId = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [t, trackingNumber]);

  const tone = useMemo(() => {
    const s = data?.status?.toUpperCase();
    if (s === "DELIVERED") return "success";
    if (s === "RETURNED" || s === "CANCELLED" || s === "FAILED") return "danger";
    return "brand";
  }, [data?.status]);
  const statusLabel = data ? t(`statuses.${data.status.toLowerCase()}` as any) : "";

  return (
    <main className="aabru-page">
      <AabruPageHero crumb="Track your order" eyebrow="Customer care" title={t("title")} intro={t("subtitle")} meta={<>{t("trackingNumber")}: <strong>{trackingNumber || "…"}</strong></>} />
      <div className="aabru-container">
        <div className="aabru-track">
          <section className="aabru-track-card" aria-live="polite" aria-busy={loading}>
            {loading && !data ? <p className="aabru-track-hint">{t("loading")}</p> : null}
            {error ? <>
              <h2>{t("notFound")}</h2>
              <p>{error}</p>
              <TrackOrderForm initialValue={trackingNumber} />
            </> : null}
            {!error && data ? <>
              <span className="aabru-track-status" data-tone={tone}>{statusLabel}</span>
              <dl className="aabru-track-details">
                <div><dt>{t("courier")}</dt><dd>{data.courier?.name || t("notAvailable")}{data.courier?.type ? ` (${data.courier.type})` : ""}</dd></div>
                <div><dt>{t("courierStatus")}</dt><dd>{data.courierStatus || t("notAvailable")}</dd></div>
                {data.order ? <>
                  <div><dt>{t("orderNumber")}</dt><dd>#{data.order.id}</dd></div>
                  <div><dt>{t("recipient")}</dt><dd>{data.order.name}</dd></div>
                  <div><dt>{t("phone")}</dt><dd>{data.order.phone_number}</dd></div>
                </> : null}
                <div><dt>{t("updatedAt")}</dt><dd>{data.lastSyncedAt ? new Date(data.lastSyncedAt).toLocaleString(locale) : t("notAvailable")}</dd></div>
              </dl>
              {data.trackingUrl ? <a href={data.trackingUrl} target="_blank" rel="noreferrer" className="aabru-btn aabru-btn-primary">{t("openCourier")} <ArrowUpRight size={16} aria-hidden="true" /></a> : null}
            </> : null}
            <TrackSignInHint />
          </section>
          <section className="aabru-track-card" aria-label="Delivery progress">
            <h2>Delivery progress</h2>
            <p>{statusLabel || t("loading")}</p>
            <TrackJourney status={data?.status} />
          </section>
        </div>
        <AabruHelpBand exclude="/track" title="Need help with a delivery?" />
      </div>
    </main>
  );
}
