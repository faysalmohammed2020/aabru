"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Headphones,
  Loader2,
  Mail,
  MapPin,
  MessageSquareText,
  PackageSearch,
  Phone,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { useTranslations } from "next-intl";

type ContactPageClientProps = {
  siteTitle: string;
  contactEmail: string | null;
  contactNumber: string | null;
  address: string | null;
  initialSubject: string;
};

export default function ContactPageClient({
  siteTitle,
  contactEmail,
  contactNumber,
  address,
  initialSubject,
}: ContactPageClientProps) {
  const t = useTranslations("StorefrontSupport.contact");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: initialSubject,
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmitStatus("idle");
    setErrorMessage("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(t("errors.send"));
      }

      setSubmitStatus("success");
      setFormData({ name: "", email: "", subject: "", message: "" });
    } catch (error) {
      setSubmitStatus("error");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : t("errors.send"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateField = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  return <main className="bg-[var(--a-surface,_#fcf8fd)] text-[var(--a-strong,_#3e3549)] pb-20 [&_em]:[font-family:var(--font-editorial-serif),_Georgia,_serif] [&_em]:font-normal [&_em]:text-[var(--a-brand,_#aa0083)] [&_a:focus-visible]:[outline:2px_solid_var(--a-brand,_#aa0083)] [&_a:focus-visible]:[outline-offset:4px] max-[761px]:pb-10">
    <header className="max-w-[1240px] m-auto p-[75px_40px_48px] [&_>span:first-child]:text-[var(--a-brand,_#aa0083)] [&_h1]:text-[clamp(18px,_2vw,_24px)] [&_h1]:font-normal [&_h1]:tracking-[-0.02em] [&_h1_>_span]:block [&_h1_>_span]:text-[clamp(52px,_6.5vw,_88px)] [&_h1_>_span]:leading-[1.15] [&_h1_>_span]:tracking-[-0.06em] [&_h1_>_span]:mt-[6px] max-[761px]:p-[45px_24px_32px] max-[761px]:[&_h1_>_span]:text-[60px]">
      <span className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] font-semibold leading-[1.8]">{t("eyebrow", { site: siteTitle })}</span>
      <div className="grid [grid-template-columns:1.2fr_1fr] items-end gap-[60px] [margin:20px_0_30px] [&_>_p]:text-[16px] [&_>_p]:leading-[1.9] [&_>_p]:max-w-[420px] [&_>_p]:text-[var(--a-text,_#5d536c)] [&_>_p]:pb-2 max-[761px]:grid-cols-1 max-[761px]:gap-5 max-[761px]:mb-5"><h1>{t("title")}<span>Let’s <em>connect.</em></span></h1><p>{t("subtitle")}</p></div>
      <span className="[font-family:var(--font-editorial-serif),_Georgia,_serif] text-[19px] italic text-[var(--a-muted,_#8a8098)] max-[761px]:text-[17px]">A little conversation can go a long way.</span>
    </header>

    <section className="grid [grid-template-columns:repeat(auto-fit,_minmax(220px,_1fr))] max-w-[1160px] [margin:0_auto_55px] [border-top:1px_solid_var(--a-border,_#d9d3e1)] [border-bottom:1px_solid_var(--a-border,_#d9d3e1)] max-[1221px]:mx-[30px] max-[761px]:grid-cols-1 max-[761px]:[margin:0_24px_32px]" aria-label={t("information.title")}>
      {contactEmail && <a href={`mailto:${contactEmail}`} className="flex items-start gap-[18px] p-[30px_24px] [transition:background_0.2s] [&_+a]:[border-inline-start:1px_solid_var(--a-border,_#d9d3e1)] [&:hover]:bg-[var(--a-light,_#f6ecf8)] [&_>_svg]:text-[var(--a-brand,_#aa0083)] [&_>_svg]:w-[23px] [&_>_svg]:shrink-0 [&_>_svg]:mt-[2px] [&_>_span]:text-[12px] [&_>_span]:text-[var(--a-text,_#5d536c)] [&_>_span]:min-w-0 [&_strong]:block [&_strong]:text-[17px] [&_strong]:font-medium [&_strong]:text-[var(--a-strong,_#3e3549)] [&_strong]:[margin:8px_0] [&_strong]:[overflow-wrap:anywhere] [&_small]:block [&_small]:text-[13px] [&_small]:leading-[1.6] max-[761px]:p-[22px_0] max-[761px]:[&_+a]:[border-inline-start:0] max-[761px]:[&_+a]:[border-top:1px_solid_var(--a-border,_#d9d3e1)] motion-reduce:transition-none"><Mail aria-hidden="true" /><span>{t("information.email")}<strong>{contactEmail}</strong><small>Start a conversation</small></span></a>}
      {contactNumber && <a href={`tel:${contactNumber}`} className="flex items-start gap-[18px] p-[30px_24px] [transition:background_0.2s] [&_+a]:[border-inline-start:1px_solid_var(--a-border,_#d9d3e1)] [&:hover]:bg-[var(--a-light,_#f6ecf8)] [&_>_svg]:text-[var(--a-brand,_#aa0083)] [&_>_svg]:w-[23px] [&_>_svg]:shrink-0 [&_>_svg]:mt-[2px] [&_>_span]:text-[12px] [&_>_span]:text-[var(--a-text,_#5d536c)] [&_>_span]:min-w-0 [&_strong]:block [&_strong]:text-[17px] [&_strong]:font-medium [&_strong]:text-[var(--a-strong,_#3e3549)] [&_strong]:[margin:8px_0] [&_strong]:[overflow-wrap:anywhere] [&_small]:block [&_small]:text-[13px] [&_small]:leading-[1.6] max-[761px]:p-[22px_0] max-[761px]:[&_+a]:[border-inline-start:0] max-[761px]:[&_+a]:[border-top:1px_solid_var(--a-border,_#d9d3e1)] motion-reduce:transition-none"><Phone aria-hidden="true" /><span>{t("information.phone")}<strong>{contactNumber}</strong><small>We’re here to listen</small></span></a>}
      <Link href="/ecommerce/user/orders" className="flex items-start gap-[18px] p-[30px_24px] [transition:background_0.2s] [&_+a]:[border-inline-start:1px_solid_var(--a-border,_#d9d3e1)] [&:hover]:bg-[var(--a-light,_#f6ecf8)] [&_>_svg]:text-[var(--a-brand,_#aa0083)] [&_>_svg]:w-[23px] [&_>_svg]:shrink-0 [&_>_svg]:mt-[2px] [&_>_span]:text-[12px] [&_>_span]:text-[var(--a-text,_#5d536c)] [&_>_span]:min-w-0 [&_strong]:block [&_strong]:text-[17px] [&_strong]:font-medium [&_strong]:text-[var(--a-strong,_#3e3549)] [&_strong]:[margin:8px_0] [&_strong]:[overflow-wrap:anywhere] [&_small]:block [&_small]:text-[13px] [&_small]:leading-[1.6] max-[761px]:p-[22px_0] max-[761px]:[&_+a]:[border-inline-start:0] max-[761px]:[&_+a]:[border-top:1px_solid_var(--a-border,_#d9d3e1)] motion-reduce:transition-none"><PackageSearch aria-hidden="true" /><span>{t("orderHelp.title")}<strong>{t("orderHelp.action")}</strong><small>{t("orderHelp.description")}</small></span></Link>
    </section>

    <section className="grid [grid-template-columns:0.85fr_1.15fr] max-w-[1160px] m-auto bg-[var(--a-light,_#f6ecf8)] max-[1221px]:mx-[30px] max-[761px]:grid-cols-1 max-[761px]:mx-6" aria-labelledby="contact-form-title">
      <aside className="flex flex-col min-w-0 [&_h2]:text-[clamp(30px,_3vw,_42px)] [&_h2]:font-medium [&_h2]:leading-[1.15] [&_h2]:tracking-[-0.04em] [&_h2]:[margin:22px_0]">
        <div className="p-[44px_36px] [&_>span:first-child]:text-[var(--a-brand,_#aa0083)] [&_>_p]:text-[15px] [&_>_p]:leading-[1.85] [&_>_p]:text-[var(--a-text,_#5d536c)] max-[761px]:p-[30px_24px]"><span className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] font-semibold leading-[1.8]">HERE FOR YOU</span><h2>Every detail matters.<br /><em>So do you.</em></h2><p>From finding your next favourite to a question about your order, let’s make things a little easier.</p>
          {address && <div className="flex gap-[13px] mt-7 [&_>_svg]:shrink-0 [&_>_svg]:text-[var(--a-brand,_#aa0083)] [&_>_svg]:mt-[3px] [&_strong]:text-[13px] [&_strong]:font-semibold [&_p]:text-[14px] [&_p]:leading-[1.7] [&_p]:whitespace-pre-line [&_p]:mt-[5px] [&_p]:text-[var(--a-text,_#5d536c)]"><MapPin size={20} aria-hidden="true" /><div><strong>{t("information.address")}</strong><p>{address}</p></div></div>}
          <div className="flex gap-[13px] mt-7 [&_>_svg]:shrink-0 [&_>_svg]:text-[var(--a-brand,_#aa0083)] [&_>_svg]:mt-[3px] [&_strong]:text-[13px] [&_strong]:font-semibold [&_p]:text-[14px] [&_p]:leading-[1.7] [&_p]:whitespace-pre-line [&_p]:mt-[5px] [&_p]:text-[var(--a-text,_#5d536c)]"><Clock3 size={20} aria-hidden="true" /><div><strong>{t("information.onlineStore")}</strong><p>{t("information.alwaysOpen")}</p></div></div>
        </div>
        <div className="relative min-h-[230px] flex-1 overflow-hidden [&_img]:object-cover [&_img]:[object-position:70%_center] [&::after]:[content:''] [&::after]:absolute [&::after]:[inset:0] [&::after]:[background:linear-gradient(90deg,_rgba(50,_14,_45,_0.5),_transparent)] [&_>_span]:absolute [&_>_span]:z-[1] [&_>_span]:left-[30px] [&_>_span]:bottom-7 [&_>_span]:text-[white] [&_>_span]:[font-family:var(--font-editorial-serif),_Georgia,_serif] [&_>_span]:text-[29px] [&_>_span]:leading-[1.15] max-[761px]:min-h-[210px]"><Image src="/aabru/banners/hero-women.png" alt="Aabru modest fashion in signature purple tones" fill sizes="(max-width: 760px) 100vw, 480px" /><span>Thoughtfully made.<br />Personally yours.</span></div>
      </aside>

      <div className="bg-[var(--a-surface,_#fcf8fd)] [border:1px_solid_var(--a-border,_#d9d3e1)] p-12 [&_>span:first-child]:text-[var(--a-brand,_#aa0083)] [&_h2]:text-[32px] [&_h2]:font-medium [&_h2]:tracking-[-0.04em] [&_h2]:[margin:15px_0_32px] max-[761px]:p-[32px_24px]">
        <span className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] font-semibold leading-[1.8]"><MessageSquareText size={15} aria-hidden="true" /> A NOTE TO AABRU</span>
        <h2 id="contact-form-title">{t("form.title")}</h2>
        <form onSubmit={handleSubmit} className="grid gap-[25px] [&_label]:grid [&_label]:gap-[10px] [&_label]:min-w-0 [&_label]:text-[13px] [&_label]:font-medium [&_input]:w-full [&_input]:min-w-0 [&_input]:[border:1px_solid_var(--a-border,_#d9d3e1)] [&_input]:rounded-none [&_input]:bg-[transparent] [&_input]:text-[var(--a-strong,_#3e3549)] [&_input]:[font:inherit] [&_input]:text-[16px] [&_input]:font-normal [&_input]:p-[13px_14px] [&_input]:[transition:border-color_0.2s] [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:[border:1px_solid_var(--a-border,_#d9d3e1)] [&_textarea]:rounded-none [&_textarea]:bg-[transparent] [&_textarea]:text-[var(--a-strong,_#3e3549)] [&_textarea]:[font:inherit] [&_textarea]:text-[16px] [&_textarea]:font-normal [&_textarea]:p-[13px_14px] [&_textarea]:[transition:border-color_0.2s] [&_input]:min-h-12 [&_textarea]:resize-y [&_textarea]:min-h-[150px] [&_input:focus]:[outline:2px_solid_var(--a-brand,_#aa0083)] [&_input:focus]:[outline-offset:2px] [&_input:focus]:[border-color:transparent] [&_textarea:focus]:[outline:2px_solid_var(--a-brand,_#aa0083)] [&_textarea:focus]:[outline-offset:2px] [&_textarea:focus]:[border-color:transparent] motion-reduce:[&_input]:transition-none motion-reduce:[&_textarea]:transition-none">
          <div className="grid grid-cols-2 gap-[22px] max-[761px]:grid-cols-1">
            <label><span>{t("form.name")}</span><input required minLength={2} maxLength={100} autoComplete="name" name="name" value={formData.name} onChange={updateField} /></label>
            <label><span>{t("form.email")}</span><input required maxLength={254} type="email" autoComplete="email" name="email" value={formData.email} onChange={updateField} /></label>
          </div>
          <label><span>{t("form.subject")}</span><input required minLength={3} maxLength={120} name="subject" value={formData.subject} onChange={updateField} /></label>
          <label><span>{t("form.message")}</span><textarea required minLength={10} maxLength={3000} rows={6} name="message" value={formData.message} onChange={updateField} /></label>
          {submitStatus === "success" && <div role="status" className="flex gap-[10px] p-[14px] text-[14px] leading-[1.6] text-[#167047] bg-[#eaf8ef] [&_svg]:shrink-0"><CheckCircle2 size={20} aria-hidden="true" /><span>{t("form.success")}</span></div>}
          {submitStatus === "error" && <div role="alert" className="flex gap-[10px] p-[14px] text-[14px] leading-[1.6] text-[#a52338] bg-[#fff0f2] [&_svg]:shrink-0"><AlertCircle size={20} aria-hidden="true" /><span>{errorMessage}</span></div>}
          <div className="flex justify-between items-center gap-4 [&_>_p]:text-[12px] [&_>_p]:leading-[1.6] [&_>_p]:text-[var(--a-text,_#5d536c)] [&_button[type=submit]]:inline-flex [&_button[type=submit]]:gap-[10px] [&_button[type=submit]]:min-h-12 [&_button[type=submit]]:rounded-none [&_button[type=submit]]:bg-[var(--a-brand,_#aa0083)] [&_button[type=submit]]:text-[white] [&_button[type=submit]]:p-[12px_22px] [&_button[type=submit]]:font-medium [&_button[type=submit]:hover]:bg-[var(--a-brand-dark,_#85006a)] max-[761px]:items-start max-[761px]:flex-col max-[761px]:[&_button[type=submit]]:w-full"><p>Your questions. Our full attention.</p><Button type="submit" disabled={isSubmitting} >{isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}{isSubmitting ? t("form.sending") : t("form.send")}</Button></div>
        </form>
      </div>
    </section>

    <section className="max-w-[1160px] [margin:44px_auto_0] p-[28px_0] flex items-center gap-[22px] [border-bottom:1px_solid_var(--a-border,_#d9d3e1)] [&_>_svg]:text-[var(--a-brand,_#aa0083)] [&_>_svg]:shrink-0 [&_h2]:text-[18px] [&_h2]:font-medium [&_p]:text-[14px] [&_p]:leading-[1.7] [&_p]:text-[var(--a-text,_#5d536c)] [&_p]:mt-[5px] [&_>_a]:[margin-inline-start:auto] [&_>_a]:text-[var(--a-brand,_#aa0083)] [&_>_a]:text-[14px] [&_>_a]:whitespace-nowrap [&_>_a]:underline [&_>_a]:[text-underline-offset:5px] max-[1221px]:mx-[30px] max-[761px]:mx-6 max-[761px]:flex-wrap max-[761px]:gap-[15px] max-[761px]:[&_>_div]:flex-1 max-[761px]:[&_>_div]:[min-width:210px] max-[761px]:[&_>_a]:[margin-inline-start:45px]"><Headphones size={30} strokeWidth={1.3} aria-hidden="true" /><div><h2>{t("orderHelp.title")}</h2><p>{t("orderHelp.description")}</p></div><Link href="/ecommerce/user/orders">{t("orderHelp.action")}</Link></section>
  </main>;
}
