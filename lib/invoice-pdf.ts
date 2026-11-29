import { PDFDocument, StandardFonts, rgb, type RGB } from "pdf-lib";
import QRCode from "qrcode";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export type InvoiceData = {
  invoiceId: string;
  orderRef: string;
  orderDate: string;
  paymentMethod: string;
  paymentStatus: string;
  currency: string;
  orderUrl: string;
  customer: { name: string; email: string; phone: string };
  site: {
    SITE_NAME: string;
    SITE_WEBSITE: string;
    SITE_EMAIL: string;
    SITE_PHONE: string;
    SITE_ADDRESS: string;
  };
  items: { name: string; sku: string; quantity: number; price: number }[];
  subtotal: number;
  delivery: number;
  tax: number;
  discount: number;
  couponCode?: string | null;
  grandTotal: number;
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 32;
const RIGHT = PAGE_WIDTH - MARGIN;
const CONTENT_WIDTH = RIGHT - MARGIN;
const CONTENT_BOTTOM = 205;
const INK = rgb(0.07, 0.07, 0.065);
const MUTED = rgb(0.36, 0.35, 0.33);
const PAPER = rgb(1, 1, 1);

export async function createInvoicePdf(data: InvoiceData) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Courier);
  const bold = await pdf.embedFont(StandardFonts.CourierBold);
  const display = await pdf.embedFont(StandardFonts.Helvetica);
  const logo = await pdf.embedPng(
    await readFile(join(process.cwd(), "public", "aabru", "logo-web.png")),
  );
  pdf.setTitle(`Invoice ${data.invoiceId}`);
  pdf.setAuthor(data.site.SITE_NAME);
  pdf.setSubject(`Order ${data.orderRef}`);
  const qr = await pdf.embedPng(
    await QRCode.toBuffer(data.orderUrl, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 256,
    }),
  );
  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let cursor = 0;
  const text = (
    value: string,
    x: number,
    y: number,
    size = 9.5,
    strong = false,
    color: RGB = INK,
  ) => {
    page.drawText(value, { x, y, size, font: strong ? bold : regular, color });
  };
  const rightText = (
    value: string,
    right: number,
    y: number,
    size = 9.5,
    strong = false,
    color: RGB = INK,
  ) => {
    const font = strong ? bold : regular;
    text(
      value,
      right - font.widthOfTextAtSize(value, size),
      y,
      size,
      strong,
      color,
    );
  };
  const rule = (y: number) =>
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: RIGHT, y },
      thickness: 0.65,
      color: INK,
    });
  const wrap = (value: string, width: number, size = 9.5, strong = false) => {
    const font = strong ? bold : regular;
    const result: string[] = [];
    let current = "";
    for (const word of (value.trim() || "-").split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) {
        current = candidate;
        continue;
      }
      if (current) result.push(current);
      current = "";
      for (const character of word) {
        if (
          current &&
          font.widthOfTextAtSize(current + character, size) > width
        ) {
          result.push(current);
          current = "";
        }
        current += character;
      }
    }
    if (current) result.push(current);
    return result;
  };
  const lines = (
    values: string[],
    x: number,
    y: number,
    size = 9.5,
    strong = false,
    color = INK,
    lineHeight = 12,
  ) => {
    values.forEach((value, index) =>
      text(value, x, y - index * lineHeight, size, strong, color),
    );
  };
  const amount = (value: number) =>
    value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const header = (continued = false) => {
    page.drawRectangle({
      x: 0,
      y: 0,
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
      color: PAPER,
    });
    page.drawImage(logo, { x: MARGIN, y: 750, ...logo.scaleToFit(140, 50) });
    page.drawText("INVOICE", {
      x: RIGHT - display.widthOfTextAtSize("INVOICE", 40),
      y: 760,
      size: 40,
      font: display,
      color: INK,
    });
    const left = [
      `INVOICE NO. ${data.invoiceId}`,
      data.orderDate,
      ...(continued ? ["CONTINUED"] : []),
    ].flatMap((value) => wrap(value, CONTENT_WIDTH / 2 - 24, 9.5));
    const customer = [
      `BILLED TO ${data.customer.name}`,
      data.customer.email,
      data.customer.phone,
    ]
      .filter(Boolean)
      .flatMap((value) => wrap(value, CONTENT_WIDTH / 2 - 24, 9.5));
    const height = Math.max(left.length, customer.length) * 14 + 24;
    rule(714);
    lines(left, MARGIN, 693, 9.5, false, INK, 14);
    customer.forEach((value, index) =>
      rightText(value, RIGHT, 693 - index * 14, 9.5),
    );
    page.drawLine({
      start: { x: PAGE_WIDTH / 2, y: 714 },
      end: { x: PAGE_WIDTH / 2, y: 714 - height },
      thickness: 0.65,
      color: INK,
    });
    rule(714 - height);
    cursor = 714 - height - (continued ? 32 : 42);
  };
  const newPage = () => {
    page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    header(true);
  };
  const itemHeader = () => {
    text("ITEM", MARGIN, cursor, 9.5);
    rightText(`RATE (${data.currency})`, MARGIN + 355, cursor, 9.5);
    rightText("QTY", MARGIN + 410, cursor, 8);
    rightText("TOTAL", RIGHT, cursor, 8);
    cursor -= 16;
    rule(cursor);
    cursor -= 21;
  };
  header();
  itemHeader();
  for (const item of data.items) {
    const name = wrap(item.name, 277, 10.5);
    const sku =
      item.sku && item.sku !== "\u2014"
        ? wrap(`SKU: ${item.sku}`, 277, 8.5)
        : [];
    const content = [
      ...name.map((value) => ({ value, sku: false })),
      ...sku.map((value) => ({ value, sku: true })),
    ];
    const height = Math.max(34, content.length * 14 + 12);
    if (cursor - height < CONTENT_BOTTOM) {
      newPage();
      itemHeader();
    }
    let offset = 0;
    while (offset < content.length) {
      const capacity = Math.floor((cursor - CONTENT_BOTTOM - 12) / 14);
      if (capacity < 1) {
        newPage();
        itemHeader();
        continue;
      }
      const count = Math.min(capacity, content.length - offset);
      content.slice(offset, offset + count).forEach((line, index) => {
        text(
          line.value,
          MARGIN,
          cursor - index * 14,
          line.sku ? 8.5 : 10.5,
          false,
          line.sku ? MUTED : INK,
        );
      });
      if (offset === 0) {
        rightText(amount(item.price), MARGIN + 355, cursor, 10.5);
        rightText(String(item.quantity), MARGIN + 410, cursor, 10.5);
        rightText(amount(item.price * item.quantity), RIGHT, cursor, 10.5);
      }
      cursor -= Math.max(34, count * 14 + 12);
      offset += count;
      if (offset < content.length) {
        newPage();
        itemHeader();
      }
    }
  }
  if (!data.items.length) {
    text("No items found", MARGIN, cursor, 10.5, false, MUTED);
    cursor -= 34;
  }
  rule(cursor + 7);
  cursor -= 27;
  const summaryLeft = MARGIN + 280;
  const summary = [
    { label: "SUBTOTAL", value: data.subtotal },
    { label: "DELIVERY", value: data.delivery },
    { label: "TAX", value: data.tax },
    ...(data.discount > 0
      ? [
          {
            label: data.couponCode
              ? `DISCOUNT (${data.couponCode})`
              : "DISCOUNT",
            value: -data.discount,
          },
        ]
      : []),
  ].map((row) => ({ ...row, wrapped: wrap(row.label, 150, 9.5) }));
  const summaryHeight =
    summary.reduce((sum, row) => sum + row.wrapped.length * 14 + 8, 0) + 52;
  const payment = [
    "PAYMENT DETAILS",
    data.paymentMethod.replace(/_/g, " ").toUpperCase(),
    `STATUS: ${data.paymentStatus.toUpperCase()}`,
  ].flatMap((value) => wrap(value, 245, 9.5));
  if (cursor - Math.max(summaryHeight, payment.length * 14) < CONTENT_BOTTOM)
    newPage();
  lines(payment, MARGIN, cursor, 9.5, false, MUTED, 14);
  for (const row of summary) {
    lines(row.wrapped, summaryLeft, cursor, 9.5, false, INK, 14);
    rightText(amount(row.value), RIGHT, cursor, 10.5);
    cursor -= row.wrapped.length * 14 + 8;
  }
  cursor -= 18;
  text(`TOTAL (${data.currency})`, summaryLeft, cursor, 12, true);
  rightText(amount(data.grandTotal), RIGHT, cursor, 13, true);
  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    page = current;
    rule(168);
    const contact = [
      data.site.SITE_NAME,
      data.site.SITE_ADDRESS,
      data.site.SITE_EMAIL,
      data.site.SITE_PHONE,
      data.site.SITE_WEBSITE,
    ]
      .filter(Boolean)
      .flatMap((value) => wrap(value, 310, 8.5));
    lines(contact.slice(0, 7), MARGIN, 144, 8.5, false, INK, 11);
    page.drawImage(qr, { x: RIGHT - 49, y: 104, width: 49, height: 49 });
    rightText("VIEW YOUR ORDER", RIGHT, 94, 7.5, false, MUTED);
    text("PLEASE KEEP THIS INVOICE FOR YOUR RECORDS.", MARGIN, 49, 8);
    rightText("THANK YOU FOR YOUR BUSINESS!", RIGHT, 49, 8);
    text(data.invoiceId, MARGIN, 22, 7.5, false, MUTED);
    rightText(
      `PAGE ${index + 1} / ${pages.length}`,
      RIGHT,
      22,
      7.5,
      false,
      MUTED,
    );
  });
  return pdf.save();
}
