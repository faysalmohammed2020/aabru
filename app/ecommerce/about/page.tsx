import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Our Story | Aabru",
  description:
    "Rooted in dignity, designed for everyday life. Discover Aabru and our approach to modern modest fashion.",
};

const photos = [
  {
    src: "mens-panjabi/15451841003746-51761176805602.png",
    alt: "Charcoal panjabi with a timeless silhouette",
  },
  {
    src: "womens-scarf/9195425923298-49392270082274.jpg",
    alt: "Printed scarf styled with a soft aqua outfit",
  },
  {
    src: "mens-panjabi-set/9108062994658-48235501224162.jpg",
    alt: "Embroidered panjabi in warm terracotta",
  },
  {
    src: "womens-scarf/9195426414818-49399245832418.jpg",
    alt: "Soft blue scarf and everyday modest styling",
  },
  {
    src: "mens-panjabi/15451841593570-51761084137698.png",
    alt: "Neutral panjabi for everyday celebrations",
  },
];
function Photo({
  index,
  className = "",
}: {
  index: number;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-[var(--a-light,#f6ecf8)] [&_img]:object-cover [&_img]:object-top [&_img]:[transition:transform_.7s] motion-reduce:[&_img]:transition-none", className)}>
      <Image
        src={`/aabru/images/${photos[index].src}`}
        alt={photos[index].alt}
        fill
        sizes="(max-width: 700px) 50vw, 450px"
      />
    </div>
  );
}

export default function AboutPage() {
  return (
    <main className="bg-[var(--a-surface,#fcf8fd)] text-[var(--a-strong,#3e3549)] [&_h1]:font-medium [&_h1]:tracking-[-.055em] [&_h1]:leading-[1.12] [&_h2]:font-medium [&_h2]:tracking-[-.055em] [&_h2]:leading-[1.12] [&_h2]:text-[clamp(32px,4vw,54px)] [&_em]:[font-family:var(--font-editorial-serif),Georgia,serif] [&_em]:text-[var(--a-brand,#aa0083)] [&_em]:font-normal [&_a:focus-visible]:[outline:2px_solid_var(--a-brand,#aa0083)] [&_a:focus-visible]:[outline-offset:5px]">
      <section className="text-center p-[80px_24px_50px] overflow-hidden [&>span:first-child]:bg-[var(--a-light,#f6ecf8)] [&>span:first-child]:rounded-[30px] [&>span:first-child]:p-[7px_15px] [&>span:first-child]:tracking-[.1em] [&>span:first-child]:text-[11px] [&_h1]:text-[clamp(42px,5.2vw,72px)] [&_h1]:[margin:22px_0] [&>p]:text-[16px] [&>p]:leading-[1.8] [&>p]:text-[var(--a-text,#5d536c)] max-[701px]:pt-[50px] max-[701px]:[&>p_br]:[display:none]" aria-labelledby="about-title">
        <span className="inline-block text-[12px] font-semibold tracking-[.17em] leading-[1.6]">THE WORLD OF AABRU</span>
        <h1 id="about-title">
          Made to wear.
          <br />
          Made to <em>mean more.</em>
        </h1>
        <p>
          More than what we wear. A reflection of who we are.
          <br />
          Modern modest clothing, made for the moments that bring us together.
        </p>
        <a className="inline-flex justify-center items-center min-h-12 p-[10px_24px] text-[14px] font-medium mt-[26px] [border:1px_solid_var(--a-brand,#aa0083)] [transition:background_.2s,color_.2s] text-[var(--a-brand,#aa0083)] [&:hover]:bg-[var(--a-light,#f6ecf8)] motion-reduce:transition-none" href="#our-story">
          Discover our story
        </a>
        <div className="relative w-full max-w-[1080px] h-[690px] [margin:64px_auto_0] max-[701px]:h-[420px] max-[701px]:mt-[45px] max-[401px]:h-[355px]">
          <Photo index={0} className="absolute left-[5%] top-[0] w-[29%] h-[260px] [transform:rotate(-3deg)] z-[2] max-[701px]:h-[155px] max-[401px]:h-[130px]" />
          <Photo index={1} className="absolute left-[29%] top-[72px] w-[43%] h-[540px] z-[1] max-[701px]:top-[50px] max-[701px]:h-80 max-[701px]:w-[46%] max-[701px]:left-[27%] max-[401px]:h-[270px]" />
          <Photo index={2} className="absolute right-[0] top-6 w-[29%] h-[325px] [transform:rotate(3deg)] z-[2] max-[701px]:h-[195px] max-[401px]:h-[155px]" />
          <Photo index={3} className="absolute left-[0] top-[286px] w-[31%] h-[345px] [transform:rotate(-2deg)] z-[2] max-[701px]:top-[180px] max-[701px]:h-[200px] max-[401px]:top-[155px] max-[401px]:h-[170px]" />
          <Photo index={4} className="absolute right-[0] top-[375px] w-[29%] h-[275px] [transform:rotate(3deg)] z-[2] max-[701px]:top-[235px] max-[701px]:h-40 max-[401px]:top-[190px] max-[401px]:h-[140px]" />
          <span className="absolute bottom-[0] left-[30%] [font-family:var(--font-editorial-serif),Georgia,serif] italic text-[20px] text-[var(--a-brand,#aa0083)] max-[701px]:text-[14px] max-[701px]:left-[12%] max-[701px]:bottom-[0]">
            Different stories. One beautiful thread.
          </span>
        </div>
      </section>

      <section
        className="max-w-[1200px] m-auto p-[80px_40px_110px] grid grid-cols-2 gap-20 [scroll-margin-top:110px] [&_h2]:mt-[22px] max-[701px]:grid-cols-1 max-[701px]:gap-7 max-[701px]:p-[48px_24px_64px]"
        id="our-story"
        aria-labelledby="story-title"
      >
        <div>
          <span className="inline-block text-[12px] font-semibold tracking-[.17em] leading-[1.6]">A NAME. A FEELING. A PROMISE.</span>
          <h2 id="story-title">
            Honour in our name.
            <br />
            <em>Heart in every thread.</em>
          </h2>
        </div>
        <div className="[&_p]:text-[16px] [&_p]:leading-[1.9] [&_p]:text-[var(--a-text,#5d536c)] [&_p+p]:mt-[18px]">
          <p>
            “Aabru” means honour and dignity. For us, that is where every design
            begins: with respect for your values, your comfort and your
            individuality.
          </p>
          <p>
            From a quiet everyday moment to a long-awaited celebration, we
            believe modest clothing should help you feel completely yourself.
            Thoughtful silhouettes. Beautiful details. Room to live.
          </p>
          <span className="block [font-family:var(--font-editorial-serif),Georgia,serif] italic text-[30px] mt-[25px] text-[var(--a-brand,#aa0083)]">With care, Aabru.</span>
        </div>
      </section>

      <section className="[&_h2]:mt-[22px] grid grid-cols-2 bg-[var(--a-light,#f6ecf8)] max-[701px]:grid-cols-1" aria-labelledby="craft-title">
        <Photo index={2} className="min-h-[710px] [&_img]:[object-position:center_20%] max-[701px]:min-h-[430px]" />
        <div className="[&>p]:text-[16px] [&>p]:leading-[1.9] [&>p]:text-[var(--a-text,#5d536c)] p-[80px_clamp(28px,6vw,100px)] [&>p]:[margin:24px_0] max-[701px]:p-[48px_24px]">
          <span className="inline-block text-[12px] font-semibold tracking-[.17em] leading-[1.6]">
            THE DETAILS MAKE THE DIFFERENCE
          </span>
          <h2 id="craft-title">
            Considered design.
            <br />
            <em>Effortless feeling.</em>
          </h2>
          <p>
            Good style starts with how you feel. Our approach brings comfort,
            coverage and character into the same conversation.
          </p>
          <div className="p-[22px_0] [border-top:1px_solid_var(--a-border,#d9d3e1)] [&_h3]:text-[18px] [&_h3]:font-medium [&_p]:text-[15px] [&_p]:leading-[1.7] [&_p]:mt-[7px] [&_p]:text-[var(--a-text,#5d536c)]">
            <h3>Comfort comes first</h3>
            <p>Easy silhouettes that leave space for your everyday rhythm.</p>
          </div>
          <div className="p-[22px_0] [border-top:1px_solid_var(--a-border,#d9d3e1)] [&_h3]:text-[18px] [&_h3]:font-medium [&_p]:text-[15px] [&_p]:leading-[1.7] [&_p]:mt-[7px] [&_p]:text-[var(--a-text,#5d536c)]">
            <h3>Modesty, your way</h3>
            <p>Thoughtful coverage with a fresh, modern point of view.</p>
          </div>
          <div className="p-[22px_0] [border-top:1px_solid_var(--a-border,#d9d3e1)] [&_h3]:text-[18px] [&_h3]:font-medium [&_p]:text-[15px] [&_p]:leading-[1.7] [&_p]:mt-[7px] [&_p]:text-[var(--a-text,#5d536c)]">
            <h3>Details with purpose</h3>
            <p>
              From a considered cut to a finishing touch, every detail belongs.
            </p>
          </div>
        </div>
      </section>

      <section className="max-w-[1200px] p-[110px_40px] m-auto text-center [&_h2]:[margin:20px_0_44px] max-[701px]:p-[64px_24px]" aria-labelledby="moments-title">
        <span className="inline-block text-[12px] font-semibold tracking-[.17em] leading-[1.6]">FOR ALL THE WAYS YOU LIVE</span>
        <h2 id="moments-title">
          Everyday moments.
          <br />
          <em>Extraordinary meaning.</em>
        </h2>
        <div className="grid grid-cols-2 gap-8 text-left max-[701px]:gap-5 max-[401px]:grid-cols-1">
          <Link href="/ecommerce/products" className="[&>div:first-child]:h-[480px] [&:nth-child(2)]:pt-[75px] [&>div:last-child]:p-[22px_0] [&_span]:text-[11px] [&_span]:tracking-[.15em] [&_h3]:[font-family:var(--font-editorial-serif),Georgia,serif] [&_h3]:text-[34px] [&_h3]:font-normal [&_h3]:[margin:8px_0] [&_p]:text-[14px] [&_p]:text-[var(--a-brand,#aa0083)] [&_p]:underline [&_p]:[text-underline-offset:5px] [@media(hover:hover)]:[&:hover_img]:[transform:scale(1.035)] max-[701px]:[&>div:first-child]:h-[260px] max-[701px]:[&:nth-child(2)]:pt-[42px] max-[701px]:[&_h3]:text-[25px] max-[701px]:[&_span]:text-[10px] max-[701px]:[&_p]:leading-[1.6] max-[401px]:[&:nth-child(2)]:pt-[0] max-[401px]:[&>div:first-child]:h-[360px] motion-reduce:[&:hover_img]:transform-none">
            <Photo index={0} />
            <div>
              <span>THE EVERYDAY EDIT</span>
              <h3>A little more ease.</h3>
              <p>Find your everyday favourites</p>
            </div>
          </Link>
          <Link
            href="/ecommerce/products?sort=newest"
            className="[&>div:first-child]:h-[480px] [&:nth-child(2)]:pt-[75px] [&>div:last-child]:p-[22px_0] [&_span]:text-[11px] [&_span]:tracking-[.15em] [&_h3]:[font-family:var(--font-editorial-serif),Georgia,serif] [&_h3]:text-[34px] [&_h3]:font-normal [&_h3]:[margin:8px_0] [&_p]:text-[14px] [&_p]:text-[var(--a-brand,#aa0083)] [&_p]:underline [&_p]:[text-underline-offset:5px] [@media(hover:hover)]:[&:hover_img]:[transform:scale(1.035)] max-[701px]:[&>div:first-child]:h-[260px] max-[701px]:[&:nth-child(2)]:pt-[42px] max-[701px]:[&_h3]:text-[25px] max-[701px]:[&_span]:text-[10px] max-[701px]:[&_p]:leading-[1.6] max-[401px]:[&:nth-child(2)]:pt-[0] max-[401px]:[&>div:first-child]:h-[360px] motion-reduce:[&:hover_img]:transform-none"
          >
            <Photo index={3} />
            <div>
              <span>YOUR NEXT CHAPTER</span>
              <h3>A fresh perspective.</h3>
              <p>Explore the latest arrivals</p>
            </div>
          </Link>
        </div>
      </section>
    </main>
  );
}
