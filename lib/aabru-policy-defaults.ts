/**
 * Built-in Aabru content for the information pages.
 *
 * Shown only when the database has no published StorePolicyContent for a page
 * (admin → Policies). As soon as an admin publishes entries, those replace this.
 * The HTML here is trusted, static markup.
 */
import type { PolicyKind } from "@/lib/policy-content";

export type PolicyHighlightIcon = "truck" | "clock" | "wallet" | "refresh" | "shield" | "lock" | "scroll" | "help" | "map";

export type PolicyPageCopy = {
  eyebrow: string;
  intro: string;
  highlights: Array<{ icon: PolicyHighlightIcon; title: string; text: string }>;
  sections: Array<{ title: string; html: string }>;
};

export const POLICY_PAGE_COPY: Partial<Record<PolicyKind, PolicyPageCopy>> = {
  shipping: {
    eyebrow: "Customer care",
    intro: "From our studio to your doorstep — carefully packed and delivered across Bangladesh.",
    highlights: [
      { icon: "truck", title: "Nationwide delivery", text: "Every district, every upazila." },
      { icon: "wallet", title: "Free over ৳3,000", text: "Free delivery on qualifying orders." },
      { icon: "clock", title: "Quick dispatch", text: "Most orders leave us within 24 hours." },
      { icon: "map", title: "Live tracking", text: "Follow your parcel at every step." },
    ],
    sections: [
      {
        title: "Delivery time",
        html: `<p>Orders confirmed before 5 PM are usually dispatched the same or next working day.</p>
<table class="aabru-page-table"><thead><tr><th>Area</th><th>Estimated time</th></tr></thead><tbody>
<tr><td>Inside Dhaka city</td><td>1–3 working days</td></tr>
<tr><td>Dhaka suburbs</td><td>2–4 working days</td></tr>
<tr><td>Outside Dhaka</td><td>3–5 working days</td></tr></tbody></table>
<p>During Eid, Puja and other festive seasons, deliveries may take a little longer. We'll always keep you updated.</p>`,
      },
      {
        title: "Delivery charges",
        html: `<ul><li>Delivery charges are calculated at checkout based on your location and parcel weight.</li>
<li><strong>Free delivery</strong> on orders over ৳3,000 whenever the offer is active.</li>
<li>The exact charge is always shown before you place your order — no surprises.</li></ul>`,
      },
      {
        title: "Payment on delivery",
        html: `<p>Pay the way that suits you: <strong>bKash, Nagad, debit/credit card</strong> or <strong>cash on delivery</strong>. For cash on delivery, please keep the exact amount ready for our courier partner.</p>`,
      },
      {
        title: "Tracking your parcel",
        html: `<p>Once your order is handed to the courier, you'll receive a tracking number by SMS or email. Enter it on our <a href="/track">Track your order</a> page, or see live status anytime from <a href="/ecommerce/user/orders">My orders</a>.</p>`,
      },
      {
        title: "Receiving your order",
        html: `<ul><li>Please check that the parcel is sealed and undamaged before accepting it.</li>
<li>If something looks wrong, contact us within 24 hours with a photo and your order number.</li>
<li>If we can't reach you after several attempts, the parcel may be returned to us.</li></ul>`,
      },
    ],
  },
  returns: {
    eyebrow: "Customer care",
    intro: "Not quite right? Exchanges are simple — we want you to love every Aabru piece you wear.",
    highlights: [
      { icon: "refresh", title: "7-day exchange", text: "From the day you receive it." },
      { icon: "shield", title: "Quality promise", text: "Faulty items replaced free." },
      { icon: "wallet", title: "Easy refunds", text: "Back to your original payment." },
      { icon: "help", title: "Real people", text: "Our team guides every step." },
    ],
    sections: [
      {
        title: "Exchange policy",
        html: `<p>You can exchange any eligible item within <strong>7 days</strong> of delivery for a different size, colour or style of equal or higher value.</p>
<ul><li>Items must be unworn, unwashed and in their original condition.</li>
<li>All original tags and packaging must be attached.</li>
<li>Please include the invoice or your order number.</li></ul>`,
      },
      {
        title: "How to request an exchange",
        html: `<ol class="aabru-page-steps"><li>Contact us with your order number and the item you'd like to exchange.</li><li>Our team confirms eligibility and arranges a pickup or drop-off.</li><li>We check the item as soon as it arrives with us.</li><li>Your new item is dispatched — usually within 2–3 working days.</li></ol>`,
      },
      {
        title: "Damaged or wrong items",
        html: `<p>If your item arrives damaged, faulty or isn't what you ordered, let us know within <strong>24 hours</strong> of delivery with photos. We'll replace it at no extra cost, including delivery.</p>`,
      },
      {
        title: "Refunds",
        html: `<p>Where an exchange isn't possible, approved refunds are sent to your original payment method (or bKash/Nagad for cash on delivery orders) within <strong>7–10 working days</strong>. Delivery charges are non-refundable unless the item was faulty or incorrect.</p>`,
      },
      {
        title: "Items that can't be exchanged",
        html: `<ul><li>Altered, worn or washed items</li><li>Socks, innerwear and other hygiene products</li><li>Items bought on final clearance (marked as such)</li><li>Gift cards</li></ul>`,
      },
    ],
  },
  terms: {
    eyebrow: "Legal",
    intro: "The simple ground rules for shopping with Aabru. Please read them before placing an order.",
    highlights: [
      { icon: "scroll", title: "Fair & clear", text: "Plain-language terms." },
      { icon: "shield", title: "Secure orders", text: "Protected checkout." },
      { icon: "help", title: "Questions?", text: "Our team will explain." },
    ],
    sections: [
      {
        title: "Using our website",
        html: `<p>By browsing or purchasing from Aabru, you agree to these terms. We may update them from time to time; the version published on this page applies to your order.</p>`,
      },
      {
        title: "Your account",
        html: `<ul><li>Please provide accurate, current information when creating an account or placing an order.</li><li>You are responsible for keeping your password confidential.</li><li>We may suspend accounts that are used fraudulently or abusively.</li></ul>`,
      },
      {
        title: "Products & pricing",
        html: `<p>We make every effort to show our products' colours, fabrics and sizes accurately, but slight differences may occur due to screens and lighting. All prices are in Bangladeshi Taka (৳). Prices and availability may change without notice, and we reserve the right to correct pricing errors.</p>`,
      },
      {
        title: "Orders & payment",
        html: `<p>An order is confirmed once you receive our confirmation. We may cancel an order if an item is unavailable, a pricing error occurs or payment cannot be verified — any amount paid will be refunded in full.</p>`,
      },
      {
        title: "Delivery, exchanges & refunds",
        html: `<p>Delivery is covered by our <a href="/ecommerce/shipping">Shipping &amp; delivery</a> policy, and exchanges and refunds by our <a href="/ecommerce/returns">Returns &amp; exchange</a> policy.</p>`,
      },
      {
        title: "Intellectual property",
        html: `<p>All content on this website — including designs, photographs, logos and text — belongs to Aabru and may not be copied or used without our written permission.</p>`,
      },
      {
        title: "Governing law",
        html: `<p>These terms are governed by the laws of the People's Republic of Bangladesh.</p>`,
      },
    ],
  },
  privacy: {
    eyebrow: "Legal",
    intro: "Your trust is part of our name. Here's how we collect, use and protect your personal information.",
    highlights: [
      { icon: "lock", title: "Kept private", text: "We never sell your data." },
      { icon: "shield", title: "Secure payments", text: "Handled by trusted gateways." },
      { icon: "help", title: "Your choice", text: "Update or delete anytime." },
    ],
    sections: [
      {
        title: "Information we collect",
        html: `<ul><li><strong>Account details</strong> — your name, email address, phone number and password.</li><li><strong>Order details</strong> — delivery address, items purchased and payment method.</li><li><strong>Usage data</strong> — pages visited and device information, collected through cookies.</li></ul>`,
      },
      {
        title: "How we use it",
        html: `<ul><li>To process, deliver and support your orders.</li><li>To send order updates by SMS or email.</li><li>To improve our website and collections.</li><li>To share offers and new arrivals — only if you've opted in.</li></ul>`,
      },
      {
        title: "Sharing your information",
        html: `<p>We share only what is necessary with trusted partners such as courier services and payment providers, so they can complete your order. We never sell or rent your personal information.</p>`,
      },
      {
        title: "Payment security",
        html: `<p>Card and mobile-wallet payments are processed securely by our payment partners. Aabru does not store your full card details.</p>`,
      },
      {
        title: "Cookies",
        html: `<p>Cookies keep your bag and login working and help us understand how the site is used. You can disable them in your browser, though some features may stop working.</p>`,
      },
      {
        title: "Your rights",
        html: `<p>You can view and update your details from <a href="/ecommerce/user/profile">My account</a>, unsubscribe from marketing at any time, or <a href="/ecommerce/contact">contact us</a> to request deletion of your data.</p>`,
      },
    ],
  },
};

/** Default FAQ shown when no FAQ entries are published. */
export const DEFAULT_FAQ: Array<{ id: string; category: string; question: string; answer: string }> = [
  { category: "Orders", question: "How do I place an order?", answer: "Choose your item, select a size and colour, and tap Add to bag. When you're ready, open your bag and follow the checkout steps. You'll receive a confirmation as soon as your order is placed." },
  { category: "Orders", question: "Can I change or cancel my order?", answer: "Yes — contact us as soon as possible. We can usually change or cancel an order until it has been handed to the courier." },
  { category: "Orders", question: "Do I need an account to shop?", answer: "An account makes it easy to track orders, save addresses and keep a wishlist, and it only takes a minute to create one." },
  { category: "Delivery", question: "How long does delivery take?", answer: "Inside Dhaka usually 1–3 working days, and outside Dhaka 3–5 working days. Festive seasons may take a little longer." },
  { category: "Delivery", question: "Do you deliver across Bangladesh?", answer: "Yes, we deliver nationwide to every district through our trusted courier partners." },
  { category: "Delivery", question: "How can I track my order?", answer: "Use the tracking number we send you on the Track your order page, or see live status from My orders in your account." },
  { category: "Payment", question: "Which payment methods do you accept?", answer: "bKash, Nagad, Visa, Mastercard, American Express and cash on delivery." },
  { category: "Payment", question: "Is it safe to pay online?", answer: "Yes. Payments are processed by secure, trusted payment gateways and we never store your full card details." },
  { category: "Exchange & returns", question: "What is your exchange policy?", answer: "You can exchange unworn items with their original tags within 7 days of delivery. See our Returns & exchange page for full details." },
  { category: "Exchange & returns", question: "What if my item arrives damaged?", answer: "Let us know within 24 hours with photos and your order number — we'll replace it free of charge." },
  { category: "Size & care", question: "How do I find my size?", answer: "Each product page includes a size guide. If you're between sizes, our team is happy to recommend the best fit — just send us a message." },
  { category: "Size & care", question: "How should I care for my Aabru pieces?", answer: "Most pieces are best washed gently in cold water, dried in shade and ironed on medium heat. Check the care label for specific instructions." },
].map((item, index) => ({ id: `default-faq-${index + 1}`, ...item }));
