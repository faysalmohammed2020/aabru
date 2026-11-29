import { prisma } from "@/lib/prisma";

import StickerPrintToolbar from "@/app/admin/operations/products/stickers/StickerPrintToolbar";
import {
  STICKER_SIZE_PRESETS,
  normalizeBooleanFlag,
  normalizeCopies,
  normalizeStickerSize,
} from "@/app/admin/operations/products/stickers/sticker-config";
import type { CSSProperties } from "react";

export const dynamic = "force-dynamic";

type SearchParams = {
  variantIds?: string;
  size?: string;
  copies?: string;
  qr?: string;
  price?: string;
};

function parseVariantIds(raw?: string) {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isFinite(value) && value > 0),
    ),
  );
}

function formatOptions(options: unknown) {
  if (!options || typeof options !== "object" || Array.isArray(options)) {
    return "";
  }

  return Object.entries(options as Record<string, unknown>)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(" | ");
}

function buildCodeImageUrl(codeId: number) {
  return `/api/product-codes/${codeId}/image?format=svg`;
}

export default async function StickerPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const variantIds = parseVariantIds(params.variantIds);
  const selectedSize = normalizeStickerSize(params.size);
  const copies = normalizeCopies(params.copies);
  const includeQr = normalizeBooleanFlag(params.qr, true);
  const includePrice = normalizeBooleanFlag(params.price, true);
  const sizePreset = STICKER_SIZE_PRESETS[selectedSize];

  if (variantIds.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10">
        <p className="text-lg font-semibold text-foreground">
          No variants selected
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Open the product manager, choose one or more variants, then use the
          sticker print action.
        </p>
      </main>
    );
  }

  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: {
      product: {
        select: {
          id: true,
          name: true,
        },
      },
      codes: {
        where: { isPrimary: true, status: "ACTIVE" },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { id: "asc" },
  });

  const sortedVariants = variantIds
    .map((variantId) => variants.find((variant) => variant.id === variantId))
    .filter((variant): variant is NonNullable<typeof variant> =>
      Boolean(variant),
    );

  const labels = sortedVariants.flatMap((variant) =>
    Array.from({ length: copies }, (_, copyIndex) => ({
      variant,
      copyIndex: copyIndex + 1,
    })),
  );

  return (
    <main className="print-sticker-screen mx-auto max-w-7xl px-6 py-8" data-tailwind-scope="tw-app-print-stickers-page-0" style={{ "--print-value-0": `${sizePreset.widthMm}mm`, "--print-value-1": `${sizePreset.gapMm}mm`, "--print-value-2": `${sizePreset.widthMm}mm`, "--print-value-3": `${sizePreset.minHeightMm}mm`, "--print-value-4": `${sizePreset.radiusMm}mm`, "--print-value-5": `${sizePreset.paddingMm}mm`, "--print-value-6": `${sizePreset.titleFontPx}px`, "--print-value-7": `${Math.max(sizePreset.metaFontPx - 1, 6)}px`, "--print-value-8": `${Math.max(sizePreset.metaFontPx - 1, 6)}px`, "--print-value-9": `${sizePreset.metaFontPx}px`, "--print-value-10": `${sizePreset.optionsFontPx}px`, "--print-value-11": includeQr ? `${sizePreset.sideWidthMm}mm` : "auto", "--print-value-12": `${Math.max(sizePreset.metaFontPx - 1, 6)}px`, "--print-value-13": `${sizePreset.barcodeHeightMm}mm`, "--print-value-14": `${Math.max(sizePreset.metaFontPx - 1, 6)}px`, "--print-value-15": `${sizePreset.qrSizeMm}mm`, "--print-value-16": `${sizePreset.qrSizeMm}mm` } as CSSProperties}>
      <StickerPrintToolbar
        count={sortedVariants.length}
        copies={copies}
        size={selectedSize}
        includeQr={includeQr}
        includePrice={includePrice}
        variantIds={variantIds}
        basePath="/print/stickers"
      />

      <section className="sticker-preview-shell">
        <section className="sticker-sheet">
          {labels.map(({ variant, copyIndex }) => {
            const barcode =
              variant.codes.find((code) => code.kind === "BARCODE") ?? null;
            const qrCode =
              variant.codes.find((code) => code.kind === "QRCODE") ?? null;
            const optionsText = formatOptions(variant.options);

            return (
              <article
                key={`${variant.id}-${copyIndex}`}
                className="sticker-card"
              >
                <div className="sticker-topline" />
                <div className="sticker-header">
                  <div className="sticker-header-row">
                    <p className="sticker-title">{variant.product.name}</p>
                    <span className="sticker-badge">Variant #{variant.id}</span>
                  </div>
                  <div className="sticker-sku-row">
                    <span className="sticker-sku-label">SKU</span>
                    <p className="sticker-sku">{variant.sku}</p>
                  </div>
                  {optionsText ? (
                    <p className="sticker-options">{optionsText}</p>
                  ) : (
                    <p className="sticker-options sticker-options-empty">
                      Standard variant
                    </p>
                  )}
                </div>

                <div className="sticker-body">
                  <div className="sticker-barcode-wrap">
                    <div className="sticker-panel-title">Barcode</div>
                    {barcode ? (
                      <img
                        src={buildCodeImageUrl(barcode.id)}
                        alt={`Barcode for ${variant.sku}`}
                        className="sticker-barcode"
                      />
                    ) : (
                      <div className="sticker-missing">Barcode missing</div>
                    )}
                    {barcode ? (
                      <p className="sticker-code-value">{barcode.value}</p>
                    ) : null}
                  </div>

                  <div className="sticker-side">
                    {includeQr && qrCode ? (
                      <div className="sticker-qr-wrap">
                        <div className="sticker-panel-title">QR</div>
                        <img
                          src={buildCodeImageUrl(qrCode.id)}
                          alt={`QR code for ${variant.sku}`}
                          className="sticker-qr"
                        />
                      </div>
                    ) : includeQr ? (
                      <div className="sticker-missing">QR missing</div>
                    ) : null}
                    <div className="sticker-meta">
                      {includePrice ? (
                        <p>
                          {variant.currency} {String(variant.price)}
                        </p>
                      ) : null}
                      <p>Variant #{variant.id}</p>
                      {copies > 1 ? (
                        <p>
                          Copy {copyIndex}/{copies}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </section>


    </main>
  );
}
