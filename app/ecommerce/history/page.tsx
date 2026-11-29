import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gem, HeartHandshake, Lightbulb, PackageCheck, Scissors, Shirt } from "lucide-react";
import { AabruHelpBand, AabruPageHero } from "@/components/ecommarce/fashion/aabru/InfoPage";

export const metadata: Metadata = {
  title: "Our Story",
  description: "How every Aabru piece comes to life — from a single idea to the moments that matter in your life.",
  alternates: { canonical: "/ecommerce/history" },
};

const img = (path: string) => `/aabru/images/${path}`;

const journey = [
  { icon: Lightbulb, title: "Inspiration", text: "Every collection starts with the way you live — your days, your faith and your celebrations." },
  { icon: Gem, title: "Fabric", text: "We choose breathable, skin-friendly fabrics that suit Bangladesh's weather all year round." },
  { icon: Scissors, title: "Craft", text: "Thoughtful cuts and careful stitching give each piece modest coverage and easy movement." },
  { icon: PackageCheck, title: "Care", text: "Each order is checked, folded and packed by hand before it leaves us." },
  { icon: Shirt, title: "Your story", text: "From Jummah to Eid, from everyday errands to family dawats — it becomes yours." },
];

export default function HistoryPage() {
  return (
    <main className="aabru-page">
      <AabruPageHero
        crumb="Our story"
        eyebrow="Our story"
        title={<>Honour, woven into <em>every thread.</em></>}
        intro="Aabru was born from a simple belief: modest clothing should feel as good as it looks — graceful, comfortable and completely you."
      />

      <div className="aabru-container">
        <section className="aabru-story-intro" aria-labelledby="story-name">
          <figure className="aabru-story-figure">
            <img src={img("mens-panjabi-set/9108062994658-48235501224162.jpg")} alt="An embroidered Aabru panjabi in warm terracotta" />
            <figcaption>Crafted for the moments that matter</figcaption>
          </figure>
          <div>
            <span className="aabru-eyebrow">The meaning behind our name</span>
            <h2 id="story-name">“Aabru” means <em>honour.</em></h2>
            <p>In Bangla and Urdu, <strong>aabru</strong> speaks of dignity, respect and grace. It is the feeling we want you to carry with you whenever you wear one of our pieces.</p>
            <p>We design modern Islamic fashion for the whole family — panjabi, jubba and thobe for men; kurti, three-piece, borka and abaya for women; and festive favourites for the little ones.</p>
            <p>Every design starts with respect for your values and ends with something you'll reach for again and again.</p>
            <Link className="aabru-link" href="/ecommerce/about">Discover the world of Aabru <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        </section>

        <section aria-labelledby="story-journey">
          <div className="aabru-story-heading">
            <span className="aabru-eyebrow">From idea to wardrobe</span>
            <h2 id="story-journey">How an Aabru piece <em>comes to life.</em></h2>
            <p>Five quiet steps, each one taken with care.</p>
          </div>
          <ol className="aabru-story-journey">
            {journey.map((step, index) => (
              <li key={step.title}>
                <span><step.icon size={22} aria-hidden="true" /></span>
                <small>{String(index + 1).padStart(2, "0")}</small>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="aabru-story-values" aria-labelledby="story-values">
          <figure className="aabru-story-figure">
            <img src={img("womens-scarf/9195425923298-49392270082274.jpg")} alt="A printed scarf styled with a soft, modest outfit" loading="lazy" />
          </figure>
          <div>
            <span className="aabru-eyebrow">What we stand for</span>
            <h2 id="story-values" className="aabru-story-title">Our promise <em>to you.</em></h2>
            <dl>
              <div><dt>Modesty, beautifully</dt><dd>Thoughtful coverage with a fresh, modern point of view — never a compromise on style.</dd></div>
              <div><dt>Comfort comes first</dt><dd>Easy silhouettes and breathable fabrics that keep up with your everyday rhythm.</dd></div>
              <div><dt>Quality you can feel</dt><dd>Neat finishing, lasting colours and details that are made to be noticed.</dd></div>
              <div><dt>Care beyond checkout</dt><dd>Nationwide delivery, a simple 7-day exchange and a team that's always happy to help.</dd></div>
            </dl>
          </div>
        </section>

        <section className="aabru-story-quote" aria-label="A note from Aabru">
          <HeartHandshake size={34} aria-hidden="true" style={{ color: "var(--a-brand)", margin: "0 auto 18px" }} />
          <blockquote>“Different stories. One beautiful thread. Thank you for making Aabru part of yours.”</blockquote>
          <div>
            <Link href="/ecommerce/products?sort=newest" className="aabru-btn aabru-btn-primary">Shop new arrivals <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href="/ecommerce/about" className="aabru-btn aabru-btn-ghost">About Aabru</Link>
          </div>
        </section>

        <AabruHelpBand title="We'd love to hear from you" text="Questions about a collection, sizing or an order? Our team is just a message away." />
      </div>
    </main>
  );
}
