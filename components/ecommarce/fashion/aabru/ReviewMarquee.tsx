import Link from "next/link";
import { Star, Quote } from "lucide-react";
import type { AabruReview } from "@/lib/aabru-home";

function ReviewCard({ review, hidden }: { review: AabruReview; hidden?: boolean }) {
  return <figure className="aabru-review" aria-hidden={hidden || undefined}>
    <Quote className="aabru-review-quote" size={28} aria-hidden="true" />
    <div className="aabru-review-stars" aria-label={`${review.rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} fill={i < review.rating ? "currentColor" : "none"} aria-hidden="true" />)}
    </div>
    <blockquote>{review.comment.length > 180 ? `${review.comment.slice(0, 177)}…` : review.comment}</blockquote>
    <figcaption>
      {review.image ? <img src={review.image} alt="" loading="lazy" /> : <span aria-hidden="true">{review.name.charAt(0).toUpperCase()}</span>}
      <div><strong>{review.name}</strong><Link href={`/ecommerce/products/${review.product.slug}`} tabIndex={hidden ? -1 : undefined}>{review.product.name}</Link></div>
    </figcaption>
  </figure>;
}

/** Two counter-scrolling rows of customer reviews (CSS-only marquee). */
export function ReviewMarquee({ reviews }: { reviews: AabruReview[] }) {
  if (!reviews.length) return null;
  const half = Math.ceil(reviews.length / 2);
  const rows = reviews.length >= 6 ? [reviews.slice(0, half), reviews.slice(half)] : [reviews];
  return <div className="aabru-marquee-wrap">
    {rows.map((row, rowIndex) => {
      // Repeat short rows so the loop always overflows the viewport.
      const base = row.length < 4 ? [...row, ...row, ...row] : row;
      return <div key={rowIndex} className="aabru-marquee" data-reverse={rowIndex === 1} style={{ ["--marquee-duration" as string]: `${Math.max(30, base.length * 7)}s` }}>
        <div className="aabru-marquee-track">
          {base.map((review, i) => <ReviewCard key={`a-${review.id}-${i}`} review={review} hidden={i >= row.length} />)}
          {base.map((review, i) => <ReviewCard key={`b-${review.id}-${i}`} review={review} hidden />)}
        </div>
      </div>;
    })}
  </div>;
}
