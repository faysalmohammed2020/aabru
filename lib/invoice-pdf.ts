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
const INK = rgb(.07, .07, .065);
const MUTED = rgb(.36, .35, .33);
const PAPER = rgb(.956, .947, .932);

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
  const qr = await pdf.embedPng(await QRCode.toBuffer(data.orderUrl, {
    errorCorrectionLevel: "M", margin: 1, width: 256,
  }));
  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let cursor = 0;
  const text = (value: string, x: number, y: number, size = 8.5,
    strong = false, color: RGB = INK) => {
    page.drawText(value, { x, y, size, font: strong ? bold : regular, color });
  };
  const rightText = (value: string, right: number, y: number, size = 8.5,
    strong = false, color: RGB = INK) => {
    const font = strong ? bold : regular;
    text(value, right - font.widthOfTextAtSize(value, size), y, size, strong, color);
  };
  const rule = (y: number) => page.drawLine({
    start: { x: MARGIN, y }, end: { x: RIGHT, y }, thickness: .65, color: INK,
  });
  const wrap = (value: string, width: number, size = 8.5, strong = false) => {
    const font = strong ? bold : regular;
    const result: string[] = [];
    let current = "";
    for (const word of (value.trim() || "-").split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) { current = candidate; continue; }
      if (current) result.push(current);
      current = "";
      for (const character of word) {
        if (current && font.widthOfTextAtSize(current + character, size) > width) {
          result.push(current); current = "";
        }
        current += character;
      }
    }
    if (current) result.push(current);
    return result;
  };
  const lines = (values: string[], x: number, y: number, size = 8.5,
    strong = false, color = INK, lineHeight = 12) => {
    values.forEach((value, index) => text(value, x, y - index * lineHeight, size, strong, color));
  };
  const amount = (value: number) => value.toLocaleString("en-US", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const header = (continued = false) => {
    page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT, color: PAPER });
    page.drawImage(logo, { x: MARGIN, y: 750, ...logo.scaleToFit(140, 50) });
    page.drawText("INVOICE", { x: RIGHT - display.widthOfTextAtSize("INVOICE", 40),
      y: 760, size: 40, font: display, color: INK });
    const left = [`INVOICE NO. ${data.invoiceId}`, data.orderDate,
      ...(continued ? ["CONTINUED"] : [])].flatMap(value => wrap(value, CONTENT_WIDTH / 2 - 24, 8));
    const customer = [`BILLED TO ${data.customer.name}`, data.customer.email, data.customer.phone]
      .filter(Boolean).flatMap(value => wrap(value, CONTENT_WIDTH / 2 - 24, 8));
    const height = Math.max(left.length, customer.length) * 11 + 24;
    rule(714);
    lines(left, MARGIN, 695, 8, false, INK, 11);
    customer.forEach((value, index) => rightText(value, RIGHT, 695 - index * 11, 8));
    page.drawLine({ start: { x: PAGE_WIDTH / 2, y: 714 },
      end: { x: PAGE_WIDTH / 2, y: 714 - height }, thickness: .65, color: INK });
    rule(714 - height);
    cursor = 714 - height - (continued ? 38 : 85);
  };
  const newPage = () => { page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]); header(true); };
  const itemHeader = () => {
    text("ITEM", MARGIN, cursor, 8);
    rightText(`RATE (${data.currency})`, MARGIN + 355, cursor, 8);
    rightText("QTY", MARGIN + 410, cursor, 8);
    rightText("TOTAL", RIGHT, cursor, 8);
    cursor -= 16; rule(cursor); cursor -= 21;
  };
  header();
  itemHeader();
  for (const item of data.items) {
    const name = wrap(item.name, 277, 9);
    const sku = item.sku && item.sku !== "\u2014" ? wrap(`SKU: ${item.sku}`, 277, 7) : [];
    const content = [...name.map(value => ({ value, sku: false })), ...sku.map(value => ({ value, sku: true }))];
    const height = Math.max(34, content.length * 12 + 12);
    if (cursor - height < CONTENT_BOTTOM) { newPage(); itemHeader(); }
    let offset = 0;
    while (offset < content.length) {
      const capacity = Math.floor((cursor - CONTENT_BOTTOM - 12) / 12);
      if (capacity < 1) { newPage(); itemHeader(); continue; }
      const count = Math.min(capacity, content.length - offset);
      content.slice(offset, offset + count).forEach((line, index) => {
        text(line.value, MARGIN, cursor - index * 12, line.sku ? 7 : 9, false, line.sku ? MUTED : INK);
      });
      if (offset === 0) {
        rightText(amount(item.price), MARGIN + 355, cursor, 9);
        rightText(String(item.quantity), MARGIN + 410, cursor, 9);
        rightText(amount(item.price * item.quantity), RIGHT, cursor, 9);
      }
      cursor -= Math.max(34, count * 12 + 12);
      offset += count;
      if (offset < content.length) { newPage(); itemHeader(); }
    }
  }
  if (!data.items.length) { text("No items found", MARGIN, cursor, 9, false, MUTED); cursor -= 34; }
  rule(cursor + 7); cursor -= 27;
  const summaryLeft = MARGIN + 280;
  const summary = [
    { label: "SUBTOTAL", value: data.subtotal },
    { label: "DELIVERY", value: data.delivery },
    { label: "TAX", value: data.tax },
    ...(data.discount > 0 ? [{ label: data.couponCode ? `DISCOUNT (${data.couponCode})` : "DISCOUNT", value: -data.discount }] : []),
  ].map(row => ({ ...row, wrapped: wrap(row.label, 150, 8.5) }));
  const summaryHeight = summary.reduce((sum, row) => sum + row.wrapped.length * 12 + 8, 0) + 52;
  const payment = ["PAYMENT DETAILS", data.paymentMethod.replace(/_/g, " ").toUpperCase(),
    `STATUS: ${data.paymentStatus.toUpperCase()}`].flatMap(value => wrap(value, 245, 8));
  if (cursor - Math.max(summaryHeight, payment.length * 12) < CONTENT_BOTTOM) newPage();
  lines(payment, MARGIN, cursor, 8, false, MUTED, 12);
  for (const row of summary) {
    lines(row.wrapped, summaryLeft, cursor, 8.5);
    rightText(amount(row.value), RIGHT, cursor, 9);
    cursor -= row.wrapped.length * 12 + 8;
  }
  cursor -= 18;
  text(`TOTAL (${data.currency})`, summaryLeft, cursor, 10, true);
  rightText(amount(data.grandTotal), RIGHT, cursor, 11, true);
  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    page = current;
    rule(168);
    const contact = [data.site.SITE_NAME, data.site.SITE_ADDRESS, data.site.SITE_EMAIL,
      data.site.SITE_PHONE, data.site.SITE_WEBSITE].filter(Boolean).flatMap(value => wrap(value, 310, 7.5));
    lines(contact.slice(0, 7), MARGIN, 144, 7.5, false, INK, 10);
    page.drawImage(qr, { x: RIGHT - 49, y: 104, width: 49, height: 49 });
    rightText("VIEW YOUR ORDER", RIGHT, 94, 6.5, false, MUTED);
    text("PLEASE KEEP THIS INVOICE FOR YOUR RECORDS.", MARGIN, 49, 7);
    rightText("THANK YOU FOR YOUR BUSINESS!", RIGHT, 49, 7);
    text(data.invoiceId, MARGIN, 22, 7, false, MUTED);
    rightText(`PAGE ${index + 1} / ${pages.length}`, RIGHT, 22, 7, false, MUTED);
  });
  return pdf.save();
}
