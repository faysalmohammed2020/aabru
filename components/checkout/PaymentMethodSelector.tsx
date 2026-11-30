"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LabeledInput } from "@/components/ui/labeled-input";
import { ArrowLeft, Banknote, LockKeyhole, ShieldCheck, WalletCards } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

type PaymentGateway = {
  id: number;
  paymentGatewayData?: any;
};

function paymentBrand(type: string, channel?: string) {
  const brand = (type === "MANUAL" ? channel || "" : type).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (brand.includes("bkash")) return { name: "bKash", logo: "bkash" };
  if (/nagad|nogod|nagod|nagot/.test(brand)) return { name: "Nagad", logo: "nagad" };
  if (brand === "sslcommerz") return { name: "SSLCOMMERZ", logo: "sslcommerz" };
  if (brand === "eps") return { name: "EPS", logo: "eps" };
  if (brand === "portpos") return { name: "PortPos", logo: "portpos" };
  if (brand.startsWith("aibl")) return { name: "AIBL Islamic Wallet", logo: "aibl" };
  return null;
}

type Props = {
  portposPendingOrderId?: number | null;
  portposBusy?: boolean;
  aiblGuestOnly?: boolean;
  aiblPendingOrderId?: number | null;
  aiblBusy?: boolean;
  onVerifyAiblPayment?: () => void;
  epsPendingOrderId: number | null;
  epsVerificationBusy: boolean;
  onVerifyEpsPayment: () => void;
  epsEmail: string;
  onEpsEmailChange: (value: string) => void;
  epsPostcode: string;
  onEpsPostcodeChange: (value: string) => void;
  paymentGateways: PaymentGateway[];
  selectedMethod: string;
  onMethodChange: (v: string) => void;

  transactionId: string;
  onTransactionIdChange: (v: string) => void;

  paymentScreenshotUrl: string | null;
  paymentScreenshotPreview: string | null;
  onScreenshotChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isUploadingScreenshot: boolean;

  onBack: () => void;
  onNext: () => void;
  isSubmitting?: boolean;
  legalConsentAccepted: boolean;
  onLegalConsentChange: (accepted: boolean) => void;
  total: number;
};

export default function PaymentMethodSelector({
  portposPendingOrderId = null, portposBusy = false,
  aiblGuestOnly = false,
  aiblPendingOrderId = null, aiblBusy = false, onVerifyAiblPayment,
  epsEmail, onEpsEmailChange, epsPostcode, onEpsPostcodeChange,
  epsPendingOrderId, epsVerificationBusy, onVerifyEpsPayment,
  paymentGateways,
  selectedMethod,
  onMethodChange,
  transactionId,
  onTransactionIdChange,
  paymentScreenshotUrl,
  paymentScreenshotPreview,
  onScreenshotChange,
  isUploadingScreenshot,
  onBack,
  onNext,
  isSubmitting = false,
  legalConsentAccepted,
  onLegalConsentChange,
  total,
}: Props) {
  const t = useTranslations("StorefrontCommerce.payment");
  const locale = useLocale();
  // 1) /api/payment থেকে আসা গেটওয়েগুলোকে UI-friendly list বানানো
  const apiMethods = (Array.isArray(paymentGateways) ? paymentGateways : [])
    .map((p) => {
      const pg = p?.paymentGatewayData || {};
      const type = String(pg?.type || "").toUpperCase();
      if (!type) return null;

      // ইউনিক key বানাই, যাতে একাধিক manual channel আলাদা হয়
      const key =
        type === "MANUAL"
          ? `MANUAL:${String(pg?.channel || "Manual")}:${p.id}`
          : `${type}:${p.id}`;

      const title = paymentBrand(type, pg.channel)?.name ?? (
        type === "SSLCOMMERZ"
          ? "SSLCOMMERZ"
          : type === "MANUAL"
            ? String(pg?.channel || t("manualPayment"))
            : type === "AIBL_WALLET" ? "AIBL Islamic Wallet" : type === "PORTPOS" ? "PortPos"
            : type);

      return {
        key,
        type,
        title,
        raw: p,
        pg,
      };
    })
    .filter(Boolean) as Array<{
    key: string;
    type: string;
    title: string;
    raw: PaymentGateway;
    pg: any;
  }>;

  // 2) চাইলে Cash On Delivery সবসময় দেখাতে পারো (API-তে না থাকলেও)
  const methods = [
    ...(!aiblGuestOnly ? [{ key: "CashOnDelivery", type: "COD", title: t("cashOnDelivery"), pg: null as any }] : []),
    ...apiMethods,
  ];

  const isCOD = selectedMethod === "CashOnDelivery";
  const isSSL = selectedMethod?.startsWith("SSLCOMMERZ:");
  const isEPS = selectedMethod?.startsWith("EPS:");
  const isPortpos = selectedMethod?.startsWith("PORTPOS:");
  const isAibl = selectedMethod?.startsWith("AIBL_WALLET:");
  const isManual = selectedMethod?.startsWith("MANUAL:");

  const selectedManual = methods.find((m) => m.key === selectedMethod);
  const resumingPayment = epsPendingOrderId !== null || aiblPendingOrderId !== null || portposPendingOrderId !== null;

  return (
    <form className="space-y-6" noValidate={resumingPayment} onSubmit={(event) => { event.preventDefault(); onNext(); }}>
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-bold">{t("title")}</h2>
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          {t("back")}
        </Button>
      </div>

      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-primary/15 bg-primary/5 p-4 sm:p-5">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{t("totalPayable")}</p>
            <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">৳{total.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-primary/10 bg-card text-primary" aria-hidden="true"><ShieldCheck className="h-6 w-6" /></span>
        </div>

        <fieldset className="min-w-0 scroll-mt-24">
          <legend className="mb-3 text-sm font-semibold text-foreground">{locale === "bn" ? "পেমেন্ট পদ্ধতি বেছে নিন" : "Choose your payment method"}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
          {methods.map((m) => {
            const brand = paymentBrand(m.type, m.pg?.channel);
            return (
            <label
              key={m.key}
              className={[
                "relative flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors focus-within:ring-2 focus-within:ring-primary/40 focus-within:ring-offset-2 focus-within:ring-offset-background motion-reduce:transition-none",
                resumingPayment ? "cursor-default opacity-70" : "hover:border-primary/50 hover:bg-primary/[0.025]",
                selectedMethod === m.key ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/15" : "border-border bg-card",
              ].join(" ")}
            >
              <span className={`flex h-14 w-[76px] shrink-0 items-center justify-center rounded-lg border border-black/5 p-2 ${brand?.logo === "portpos" ? "bg-[#17212b]" : "bg-white"}`} aria-hidden="true">
                {brand ? <Image src={`/payment-logos/${brand.logo}.webp`} alt="" width={72} height={44} unoptimized className="h-full w-full object-contain" />
                  : m.type === "COD" ? <Banknote className="h-7 w-7 text-emerald-700" /> : <WalletCards className="h-7 w-7 text-slate-600" />}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-sm font-semibold leading-5 text-foreground">{m.title}</div>

                {/* SSL info */}
                {m.type === "SSLCOMMERZ" && (
                  <div className="text-xs text-muted-foreground">
                    {t("sslDescription")}
                  </div>
                )}
                {m.type === "EPS" && <div className="text-xs text-muted-foreground">{t("epsDescription")}</div>}
                {m.type === "PORTPOS" && <div className="text-xs text-muted-foreground">Pay securely on the PortPos hosted payment page.</div>}
                {m.type === "AIBL_WALLET" && <div className="text-xs text-muted-foreground">Continue securely on the AIBL Islamic Wallet payment page.</div>}

                {/* Manual info */}
                {m.type === "MANUAL" && (
                  <div className="text-xs text-muted-foreground">
                    {t("manualDescription")}
                  </div>
                )}

                {/* COD info */}
                {m.key === "CashOnDelivery" && (
                  <div className="text-xs text-muted-foreground">{t("codDescription")}</div>
                )}
              </div>

              <input
                type="radio"
                name="payment_method"
                required
                value={m.key}
                className="h-4 w-4 shrink-0 accent-primary"
                checked={selectedMethod === m.key}
                disabled={epsPendingOrderId !== null || aiblPendingOrderId !== null || portposPendingOrderId !== null}
                onChange={() => onMethodChange(m.key)}
              />
            </label>
          ); })}
          </div>
        </fieldset>
      </div>

      {/* ✅ Manual payment হলে extra fields দেখাবে */}
      {isManual && (
        <div className="rounded-xl border border-border p-4 space-y-4">
          <div className="text-sm text-muted-foreground">
            {t("selected")}: <span className="font-semibold text-foreground">{selectedManual?.title}</span>
          </div>

          {/* account numbers দেখাও (API থেকে) */}
          {Array.isArray(selectedManual?.pg?.accountNumbers) && (
            <div className="text-sm">
              <div className="text-muted-foreground mb-1">{t("sendMoneyTo")}:</div>
              <ul className="list-disc pl-5">
                {selectedManual!.pg.accountNumbers.map((n: string) => (
                  <li key={n} className="text-foreground font-medium">{n}</li>
                ))}
              </ul>
            </div>
          )}

          <LabeledInput
            id="transactionId"
            required
            pattern={".*\\S.*"}
            label={t("transactionId")}
            placeholder={t("transactionPlaceholder")}
            value={transactionId}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onTransactionIdChange(e.target.value)}
          />

          <div className="space-y-2">
            <label htmlFor="payment-screenshot" className="text-sm font-medium">{t("screenshot")}</label>
            <input id="payment-screenshot" type="file" accept="image/*" required={!paymentScreenshotUrl} onChange={onScreenshotChange} />
            {isUploadingScreenshot && (
              <p className="text-xs text-muted-foreground">{t("uploading")}</p>
            )}

            {(paymentScreenshotUrl || paymentScreenshotPreview) && (
              <div className="relative w-40 h-40 border border-border rounded-xl overflow-hidden bg-background">
                <Image
                  src={paymentScreenshotUrl || paymentScreenshotPreview!}
                  alt={t("screenshotAlt")}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* SSL / COD হলে extra কিছু লাগবে না */}
      {(isEPS || isPortpos) && (
        <div className="rounded-2xl border border-border bg-muted/20 p-4 sm:p-5 space-y-4">
          <p className="flex items-start gap-2 text-sm text-muted-foreground"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{isPortpos ? "You will be redirected to PortPos to complete payment." : t("epsRedirect")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
          <LabeledInput id="eps-email" label={isPortpos ? "Billing email" : t("epsEmail")} type="email" required maxLength={isPortpos ? 50 : undefined} value={epsEmail}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => onEpsEmailChange(event.target.value)} />
          <LabeledInput id="eps-postcode" label={isPortpos ? "Billing postcode" : t("epsPostcode")} required minLength={isPortpos ? 3 : 1} pattern={isPortpos ? "\\S.{1,6}\\S" : ".*\\S.*"} maxLength={isPortpos ? 8 : 20} value={epsPostcode}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => onEpsPostcodeChange(event.target.value)} />
          </div>
        </div>
      )}
      {(isSSL || isCOD) && (
        <div className="text-sm text-muted-foreground">
          {isSSL ? t("sslRedirect") : t("noPaymentNow")}
        </div>
      )}

      <div className="rounded-xl border border-border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <input
            id="checkout-legal-consent"
            type="checkbox"
            checked={legalConsentAccepted}
            onChange={(event) => onLegalConsentChange(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
            required
          />
          <label htmlFor="checkout-legal-consent" className="text-sm leading-6 text-foreground">
            {t("consent.prefix")} {""}
            <Link
              href="/ecommerce/terms"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-primary underline underline-offset-2"
            >
              {t("consent.terms")}
            </Link>{" "}
            {t("consent.and")} {""}
            <Link
              href="/ecommerce/privacy"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-primary underline underline-offset-2"
            >
              {t("consent.privacy")}
            </Link>
            {t("consent.suffix")}
          </label>
        </div>
      </div>

      {isAibl && <p className="text-sm text-muted-foreground">You will enter your wallet details on the bank-hosted payment page.</p>}
      <Button type="submit" className="w-full" aria-busy={isSubmitting || portposBusy} disabled={isSubmitting || (!selectedMethod && !resumingPayment) || (!legalConsentAccepted && !resumingPayment) || (isManual && isUploadingScreenshot && !resumingPayment) || epsVerificationBusy || aiblBusy || portposBusy}>
        {portposPendingOrderId !== null ? "Resume PortPos payment" : aiblPendingOrderId !== null ? "Resume AIBL payment" : epsPendingOrderId !== null ? t("epsResume") : t("placeOrder")}
      </Button>
      {aiblPendingOrderId !== null && <div role="status" className="space-y-2 rounded border p-3">
        <p>Pending AIBL payment for order #{aiblPendingOrderId}. This order will be reused.</p>
        <Button type="button" variant="outline" onClick={onVerifyAiblPayment} disabled={aiblBusy}>Verify pending payment</Button>
      </div>}
      {epsPendingOrderId !== null && (
        <div className="rounded border p-3 space-y-2" role="status">
          <p className="text-sm">{t("epsPendingOrder", { id: epsPendingOrderId })}</p>
          <Button type="button" variant="outline" onClick={onVerifyEpsPayment} disabled={epsVerificationBusy}>{t("epsVerify")}</Button>
        </div>
      )}
    </form>
  );
}
