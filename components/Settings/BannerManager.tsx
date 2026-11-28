"use client";

import { useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Film, ImageIcon, Pencil, Plus, Trash2, X } from "lucide-react";

const BANNER_TYPES = [
  "HERO",
  "BANNER1",
  "BANNER2",
  "PROMOTION",
  "POPUP",
] as const;

type BannerType = (typeof BANNER_TYPES)[number];

const BANNER_TYPE_TRANSLATION_KEYS: Record<
  BannerType,
  `bannerTypes.${BannerType}`
> = {
  HERO: "bannerTypes.HERO",
  BANNER1: "bannerTypes.BANNER1",
  BANNER2: "bannerTypes.BANNER2",
  PROMOTION: "bannerTypes.PROMOTION",
  POPUP: "bannerTypes.POPUP",
};

/** Where each banner type appears on the Aabru homepage. */
const PLACEMENT_HINTS: Record<BannerType, string> = {
  HERO: "Homepage hero slider (full width, auto-slides). Recommended 1920×820; mobile 900×1125.",
  BANNER1: "Mid-page banner carousel (rotates with Banner 2). Recommended 1600×560.",
  BANNER2: "Mid-page banner carousel (rotates with Banner 1). Recommended 1600×560.",
  PROMOTION: "Promotion block — use an image, or paste an .mp4/.webm or YouTube/Vimeo link for video.",
  POPUP: "Popup banner.",
};

const isBannerType = (value: string): value is BannerType =>
  BANNER_TYPES.includes(value as BannerType);

const isVideoUrl = (url: string) =>
  /\.(mp4|webm|ogg|mov|m3u8)(\?|#|$)/i.test(url) || /youtu\.?be|vimeo\.com/i.test(url);

export interface Banner {
  id: number;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  image: string;
  mobileImage?: string | null;
  buttonText?: string | null;
  buttonLink?: string | null;
  type: BannerType;
  position: number;
  isActive: boolean;
}

type BannerForm = {
  title: string;
  subtitle: string;
  description: string;
  image: string;
  mobileImage: string;
  buttonText: string;
  buttonLink: string;
  type: BannerType;
  position: number;
  isActive: boolean;
};

interface Props {
  banners: Banner[];
  onCreate: (data: BannerForm) => Promise<void>;
  onUpdate: (id: number, data: BannerForm) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

const EMPTY_FORM: BannerForm = {
  title: "",
  subtitle: "",
  description: "",
  image: "",
  mobileImage: "",
  buttonText: "",
  buttonLink: "",
  type: "HERO",
  position: 0,
  isActive: true,
};

function MediaPreview({ src, alt, className }: { src: string; alt: string; className?: string }) {
  if (/youtu\.?be|vimeo\.com/i.test(src)) {
    return <div className={`${className} flex flex-col items-center justify-center gap-2 bg-muted text-muted-foreground`}><Film className="h-7 w-7" /><span className="text-xs">Embedded video</span></div>;
  }
  if (isVideoUrl(src)) {
    return <video src={src} className={`${className} object-cover`} muted loop autoPlay playsInline />;
  }
  return <img src={src} alt={alt} className={`${className} object-cover`} loading="lazy" />;
}

export default function BannerManager({
  banners,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const t = useTranslations("AdminBannerManager");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [uploading, setUploading] = useState<"image" | "mobileImage" | null>(null);
  const [filter, setFilter] = useState<BannerType | "ALL">("ALL");
  const [form, setForm] = useState<BannerForm>(EMPTY_FORM);

  const openAdd = () => {
    setForm({ ...EMPTY_FORM, type: filter === "ALL" ? "HERO" : filter });
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (banner: Banner) => {
    setEditing(banner);
    setForm({
      title: banner.title ?? "",
      subtitle: banner.subtitle ?? "",
      description: banner.description ?? "",
      image: banner.image ?? "",
      mobileImage: banner.mobileImage ?? "",
      buttonText: banner.buttonText ?? "",
      buttonLink: banner.buttonLink ?? "",
      type: banner.type,
      position: banner.position,
      isActive: banner.isActive,
    });
    setOpen(true);
  };

  const uploadFile = async (file: File, folder: string) => {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`/api/upload/${folder}`, {
      method: "POST",
      body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.url)
      throw new Error(data?.message || t("errors.uploadFailed"));
    return data.url as string;
  };

  const handleUpload = (field: "image" | "mobileImage") => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(field);
    try {
      const url = await uploadFile(file, "banners");
      setForm(current => ({ ...current, [field]: url }));
    } catch (err: any) {
      toast.error(err?.message || t("errors.imageUploadFailed"));
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.image.trim()) {
      toast.error(t("errors.titleImageRequired"));
      return;
    }
    const payload = { ...form, title: form.title.trim(), image: form.image.trim(), mobileImage: form.mobileImage.trim(), buttonLink: form.buttonLink.trim() };

    try {
      if (editing) {
        await onUpdate(editing.id, payload);
        toast.success(t("success.updated"));
      } else {
        await onCreate(payload);
        toast.success(t("success.created"));
      }
      setOpen(false);
      setForm(EMPTY_FORM);
    } catch {
      toast.error(t("errors.operationFailed"));
    }
  };

  const visible = filter === "ALL" ? banners : banners.filter(banner => banner.type === filter);
  const mediaField = (field: "image" | "mobileImage", label: string, help: string) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      {form[field] ? (
        <div className="relative w-full overflow-hidden rounded-lg border border-border">
          <MediaPreview src={form[field]} alt={t("previewAlt")} className="h-36 w-full" />
          <Button
            type="button"
            size="icon"
            variant="destructive"
            className="absolute right-2 top-2 h-7 w-7 rounded-full"
            aria-label="Remove media"
            onClick={() => setForm({ ...form, [field]: "" })}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : (
        <div className="grid gap-2">
          <Input type="file" accept="image/*" disabled={uploading === field} onChange={handleUpload(field)} />
          <Input
            placeholder={field === "image" ? "…or paste an image / video URL (mp4, YouTube, Vimeo)" : "…or paste an image URL"}
            onBlur={(e) => { const value = e.target.value.trim(); if (value) setForm(current => ({ ...current, [field]: value })); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLInputElement).blur(); } }}
          />
        </div>
      )}
      <p className="text-xs text-muted-foreground">{uploading === field ? "Uploading…" : help}</p>
    </div>
  );

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage homepage hero slides, carousel banners and promotions.</p>
        </div>
        <Button onClick={openAdd} className="gap-2"><Plus className="h-4 w-4" />{t("actions.addBanner")}</Button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter banners by type">
        {(["ALL", ...BANNER_TYPES] as const).map(type => {
          const count = type === "ALL" ? banners.length : banners.filter(banner => banner.type === type).length;
          return <button
            key={type}
            type="button"
            role="tab"
            aria-selected={filter === type}
            onClick={() => setFilter(type)}
            className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${filter === type ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary hover:text-primary"}`}
          >
            {type === "ALL" ? "All" : t(BANNER_TYPE_TRANSLATION_KEYS[type])} <span className="opacity-70">({count})</span>
          </button>;
        })}
      </div>

      {visible.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((banner) => (
          <div key={banner.id} className="group overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-lg">
            <div className="relative">
              <MediaPreview src={banner.image} alt={banner.title || t("bannerAlt")} className="h-44 w-full" />
              <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground">{t(BANNER_TYPE_TRANSLATION_KEYS[banner.type])}</span>
              <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-semibold ${banner.isActive ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground"}`}>{banner.isActive ? t("labels.active") : t("labels.inactive")}</span>
            </div>
            <div className="space-y-3 p-4">
              <div>
                <h3 className="truncate font-semibold text-foreground">{banner.title}</h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  {isVideoUrl(banner.image) ? <Film className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />}
                  {t("labels.position")}: {banner.position}{banner.buttonLink ? ` · → ${banner.buttonLink}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => openEdit(banner)}><Pencil className="h-3.5 w-3.5" />{t("actions.edit")}</Button>
                <Button size="sm" variant="ghost" className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => { if (window.confirm(`Delete "${banner.title}"?`)) void onDelete(banner.id); }}><Trash2 className="h-3.5 w-3.5" />{t("actions.delete")}</Button>
              </div>
            </div>
          </div>
        ))}
      </div> : <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">No banners here yet.</div>}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="banner-modal-title" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-6 py-4">
              <h2 id="banner-modal-title" className="text-lg font-semibold text-foreground">{editing ? t("modal.titleEdit") : t("modal.titleNew")}</h2>
              <Button type="button" size="icon" variant="ghost" aria-label={t("actions.cancel")} onClick={() => setOpen(false)}><X className="h-4 w-4" /></Button>
            </div>

            <div className="grid gap-5 p-6 md:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-foreground">{t("fields.type")}</Label>
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  value={form.type}
                  onChange={(e) => { if (isBannerType(e.target.value)) setForm({ ...form, type: e.target.value }); }}
                >
                  {BANNER_TYPES.map(type => <option key={type} value={type}>{t(BANNER_TYPE_TRANSLATION_KEYS[type])}</option>)}
                </select>
                <p className="text-xs text-muted-foreground">{PLACEMENT_HINTS[form.type]}</p>
              </div>

              <div className="space-y-2">
                <Label>{t("fields.title")}</Label>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                <p className="text-xs text-muted-foreground">Main heading shown on the banner.</p>
              </div>

              <div className="space-y-2">
                <Label>Subtitle / eyebrow</Label>
                <Input value={form.subtitle} placeholder="e.g. Eid Collection 2026" onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Input value={form.description} placeholder="Short supporting line (optional)" onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>

              <div className="space-y-2">
                <Label>Button text</Label>
                <Input value={form.buttonText} placeholder="Shop now" onChange={(e) => setForm({ ...form, buttonText: e.target.value })} />
              </div>

              <div className="space-y-2">
                <Label>Button link</Label>
                <Input value={form.buttonLink} placeholder="/ecommerce/collections/abaya" onChange={(e) => setForm({ ...form, buttonLink: e.target.value })} />
              </div>

              {mediaField("image", form.type === "PROMOTION" ? "Image or video" : t("fields.image"), form.type === "PROMOTION" ? "Upload an image, or paste a video link." : "Desktop image.")}
              {mediaField("mobileImage", form.type === "PROMOTION" ? "Poster / mobile image" : "Mobile image (optional)", form.type === "PROMOTION" ? "Shown on mobile, and as the video poster." : "Used on phones; falls back to the desktop image.")}

              <div className="space-y-2">
                <Label>{t("fields.position")}</Label>
                <Input type="number" value={form.position} onChange={(e) => setForm({ ...form, position: Number(e.target.value) })} />
                <p className="text-xs text-muted-foreground">Lower numbers show first.</p>
              </div>

              <div className="flex items-center gap-3 self-center">
                <Switch checked={form.isActive} onCheckedChange={(val) => setForm({ ...form, isActive: val })} />
                <Label>{t("fields.active")}</Label>
              </div>
            </div>

            <div className="sticky bottom-0 flex justify-end gap-3 border-t border-border bg-card px-6 py-4">
              <Button variant="outline" onClick={() => setOpen(false)}>{t("actions.cancel")}</Button>
              <Button onClick={handleSubmit} disabled={Boolean(uploading)}>{editing ? t("actions.update") : t("actions.create")}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
