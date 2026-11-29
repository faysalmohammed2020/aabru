"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, MessageCircleQuestion, PenLine, Star, X } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { toCssLength } from "@/lib/css-values";
import type { CSSProperties } from "react";

type Review = { id: number; userId: string; rating: number; comment: string | null; createdAt: string; user: { name: string | null } };
type Question = { id: number; question: string; answer: string | null; createdAt: string; user: { name: string | null }; answeredBy: { name: string | null } | null };

const REVIEW_LIMIT = 50;
const date = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const initials = (name: string | null) => (name || "Customer").split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase();

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return <span className="aabru-voices-stars" aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <Star key={n} size={size} fill={n <= Math.round(value) ? "currentColor" : "none"} />)}</span>;
}

/** Product reviews + Q&A in one compact, fixed-height block: summary on the left, tabbed scrolling list on the right. */
export function AabruVoices({ productId }: { productId: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const meId = (session?.user as { id?: string } | undefined)?.id;
  const role = String((session?.user as { role?: string } | undefined)?.role || "user").toLowerCase();
  const mayAnswer = status === "authenticated" && role !== "user";

  const [tab, setTab] = useState<"reviews" | "questions">("reviews");
  const [composer, setComposer] = useState<"review" | "question" | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [average, setAverage] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState({ reviews: true, questions: true });
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);

  const loadReviews = useCallback(async () => {
    try {
      const response = await fetch(`/api/reviews?view=storefront&productId=${productId}&page=1&limit=${REVIEW_LIMIT}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json() as { reviews?: Review[]; averageRating?: number; pagination?: { total?: number } };
      setReviews(data.reviews ?? []);
      setAverage(Number(data.averageRating || 0));
      setReviewTotal(data.pagination?.total ?? data.reviews?.length ?? 0);
    } catch { toast.error("Unable to load reviews."); }
    finally { setLoading(current => ({ ...current, reviews: false })); }
  }, [productId]);

  const loadQuestions = useCallback(async (fresh = false) => {
    try {
      const response = await fetch(`/api/product-questions?productId=${productId}${fresh ? `&fresh=${Date.now()}` : ""}`);
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error();
      setQuestions(Array.isArray(data?.questions) ? data.questions : []);
    } catch { toast.error("Unable to load questions."); }
    finally { setLoading(current => ({ ...current, questions: false })); }
  }, [productId]);

  useEffect(() => { void loadReviews(); void loadQuestions(); }, [loadReviews, loadQuestions]);

  const mine = useMemo(() => (meId ? reviews.find(review => review.userId === meId) : undefined), [reviews, meId]);
  const distribution = useMemo(() => [5, 4, 3, 2, 1].map(star => ({ star, count: reviews.filter(review => review.rating === star).length })), [reviews]);

  const requireSignIn = () => {
    if (status === "authenticated") return false;
    router.push(`/signin?callbackUrl=${encodeURIComponent(pathname)}`);
    return true;
  };

  const openComposer = (kind: "review" | "question") => {
    if (requireSignIn()) return;
    setTab(kind === "review" ? "reviews" : "questions");
    if (kind === "review" && mine) { setRating(mine.rating); setComment(mine.comment ?? ""); }
    setComposer(kind);
  };

  const submitReview = async () => {
    if (rating < 1 || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ productId, rating, comment: comment.trim() || null }) });
      if (response.status === 401) { requireSignIn(); return; }
      if (!response.ok) throw new Error();
      toast.success(mine ? "Your review was updated" : "Thank you for your review");
      setComposer(null);
      await loadReviews();
    } catch { toast.error("Unable to submit your review. Please try again."); }
    finally { setBusy(false); }
  };

  const submitQuestion = async () => {
    const value = question.trim();
    if (value.length < 5 || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/product-questions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, question: value }) });
      if (!response.ok) throw new Error();
      toast.success("Question sent — we'll answer soon");
      setQuestion(""); setComposer(null);
      await loadQuestions(true);
    } catch { toast.error("Unable to send your question. Please try again."); }
    finally { setBusy(false); }
  };

  const submitAnswer = async (id: number) => {
    const answer = answers[id]?.trim() || "";
    if (answer.length < 2 || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/product-questions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, answer }) });
      if (!response.ok) throw new Error();
      setAnswers(current => ({ ...current, [id]: "" }));
      toast.success("Answer published");
      await loadQuestions(true);
    } catch { toast.error("Unable to publish the answer."); }
    finally { setBusy(false); }
  };

  const shownRating = hover || rating;

  return <div className="aabru-voices">
    <aside className="aabru-voices-summary">
      <div className="aabru-voices-score">
        <strong>{reviewTotal ? average.toFixed(1) : "–"}</strong>
        <div><Stars value={average} size={16} /><span>{reviewTotal ? `Based on ${reviewTotal} ${reviewTotal === 1 ? "review" : "reviews"}` : "No reviews yet"}</span></div>
      </div>
      <ul className="aabru-voices-bars" aria-label="Rating breakdown">
        {distribution.map(({ star, count }) => <li key={star}>
          <span>{star}<Star size={11} fill="currentColor" aria-hidden="true" /></span>
          <span className="aabru-voices-bar"><span className="w-[var(--ui-width)]" style={{ "--ui-width": toCssLength(`${reviews.length ? (count / reviews.length) * 100 : 0}%`) } as CSSProperties} /></span>
          <span>{count}</span>
        </li>)}
      </ul>
      <div className="aabru-voices-actions">
        <button type="button" className="aabru-btn aabru-btn-primary" onClick={() => openComposer("review")}><PenLine size={16} /> {mine ? "Edit your review" : "Write a review"}</button>
        <button type="button" className="aabru-btn aabru-btn-ghost" onClick={() => openComposer("question")}><MessageCircleQuestion size={16} /> Ask a question</button>
      </div>
    </aside>

    <div className="aabru-voices-main">
      <div className="aabru-voices-tabs" role="tablist" aria-label="Reviews and questions">
        <button type="button" role="tab" id="voices-tab-reviews" aria-controls="voices-panel" aria-selected={tab === "reviews"} onClick={() => setTab("reviews")}>Reviews <span>{reviewTotal}</span></button>
        <button type="button" role="tab" id="voices-tab-questions" aria-controls="voices-panel" aria-selected={tab === "questions"} onClick={() => setTab("questions")}>Questions <span>{questions.length}</span></button>
      </div>

      <div className="aabru-voices-scroll" id="voices-panel" role="tabpanel" aria-labelledby={`voices-tab-${tab}`} tabIndex={0}>
        {composer === "review" && tab === "reviews" ? <form className="aabru-voices-composer" onSubmit={event => { event.preventDefault(); void submitReview(); }}>
          <div className="aabru-voices-composer-head"><b>{mine ? "Update your review" : "Rate this piece"}</b><button type="button" aria-label="Close" onClick={() => setComposer(null)}><X size={16} /></button></div>
          <div className="aabru-voices-picker" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} data-on={n <= shownRating} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)}><Star size={24} fill={n <= shownRating ? "currentColor" : "none"} /></button>)}
          </div>
          <textarea value={comment} onChange={event => setComment(event.target.value.slice(0, 1000))} placeholder="How was the fabric, fit and finish?" rows={3} />
          <button type="submit" className="aabru-btn aabru-btn-primary" disabled={busy || rating < 1}>{busy ? <Loader2 size={16} className="animate-spin" /> : null}{mine ? "Update review" : "Submit review"}</button>
        </form> : null}

        {composer === "question" && tab === "questions" ? <form className="aabru-voices-composer" onSubmit={event => { event.preventDefault(); void submitQuestion(); }}>
          <div className="aabru-voices-composer-head"><b>Ask about this piece</b><button type="button" aria-label="Close" onClick={() => setComposer(null)}><X size={16} /></button></div>
          <textarea value={question} onChange={event => setQuestion(event.target.value.slice(0, 500))} placeholder="Sizing, fabric, care, delivery…" rows={3} />
          <div className="aabru-voices-composer-foot"><span>{question.length}/500</span><button type="submit" className="aabru-btn aabru-btn-primary" disabled={busy || question.trim().length < 5}>{busy ? <Loader2 size={16} className="animate-spin" /> : null}Send question</button></div>
        </form> : null}

        {tab === "reviews" ? (loading.reviews ? <p className="aabru-voices-empty">Loading reviews…</p>
          : reviews.length ? reviews.map(review => <article key={review.id} className="aabru-voices-item">
            <span className="aabru-voices-avatar" aria-hidden="true">{initials(review.user?.name)}</span>
            <div>
              <header><b>{review.user?.name || "Customer"}</b><time dateTime={review.createdAt}>{date(review.createdAt)}</time></header>
              <Stars value={review.rating} size={13} />
              {review.comment ? <p>{review.comment}</p> : null}
            </div>
          </article>)
          : <p className="aabru-voices-empty">No reviews yet — be the first to share how it fits.</p>)
        : (loading.questions ? <p className="aabru-voices-empty">Loading questions…</p>
          : questions.length ? questions.map(item => <article key={item.id} className="aabru-voices-item aabru-voices-qa">
            <span className="aabru-voices-avatar" aria-hidden="true">Q</span>
            <div>
              <header><b>{item.question}</b></header>
              <small>{item.user?.name || "Customer"} · {date(item.createdAt)}</small>
              {item.answer ? <p className="aabru-voices-answer"><b>Aabru</b>{item.answer}</p> : <small className="aabru-voices-pending">Awaiting an answer from our team</small>}
              {mayAnswer ? <div className="aabru-voices-reply">
                <input value={answers[item.id] || ""} onChange={event => setAnswers(current => ({ ...current, [item.id]: event.target.value.slice(0, 2000) }))} placeholder={item.answer ? "Update answer" : "Write an answer"} />
                <button type="button" className="aabru-btn aabru-btn-ghost" disabled={busy || (answers[item.id]?.trim().length || 0) < 2} onClick={() => void submitAnswer(item.id)}>Publish</button>
              </div> : null}
            </div>
          </article>)
          : <p className="aabru-voices-empty">No questions yet. Ask about sizing, fabric or care.</p>)}
      </div>
    </div>
  </div>;
}
