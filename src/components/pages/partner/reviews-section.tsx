"use client";

import { Star, Star as StarOutline, MessageSquareText } from "lucide-react";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState } from "@/components/shared/bits";
import { LoadingCards, fmtDate, useAsync } from "./partner-ui";

// ─── Reviews: rating summary + customer review cards ──────────────────────────

interface ReviewItem {
  id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  customerName: string;
  bookingRef: string;
  createdAt: string;
}

interface ReviewsData {
  reviews: ReviewItem[];
  summary: { avg: number; total: number; buckets: Array<{ rating: number; count: number }> };
}

export default function ReviewsSection() {
  const { data, loading, error, reload } = useAsync<ReviewsData>(
    () => api.get<ReviewsData>("/api/partner/reviews"),
    []
  );

  if (loading) return <LoadingCards count={3} />;
  if (error || !data) return <ErrorState body={error ?? undefined} onRetry={reload} />;

  const { reviews, summary } = data;
  const maxBucket = Math.max(1, ...summary.buckets.map((b) => b.count));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="navy-heading text-xl sm:text-2xl">Reviews</h2>
        <p className="mt-1 text-sm text-muted-foreground">Feedback from verified customers who redeemed at your agency.</p>
      </div>

      {reviews.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No reviews yet"
          body="Customers can review after redeeming a voucher. Reviews appear here once published."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-5">
          {/* Summary */}
          <section aria-label="Rating summary" className="card-soft p-5 lg:col-span-2">
            <div className="flex items-center gap-4">
              <p className="text-5xl font-bold text-foreground">{summary.avg.toFixed(1)}</p>
              <div>
                <StarRow rating={summary.avg} />
                <p className="mt-1 text-xs text-muted-foreground">{summary.total} review{summary.total === 1 ? "" : "s"}</p>
              </div>
            </div>
            <ul className="mt-5 space-y-2" aria-label="Rating distribution">
              {summary.buckets.map((b) => (
                <li key={b.rating} className="flex items-center gap-2.5">
                  <span className="w-10 shrink-0 text-xs font-medium text-muted-foreground">{b.rating} ★</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${Math.round((b.count / maxBucket) * 100)}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-xs text-muted-foreground">{b.count}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-xl bg-secondary px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
              Reviews can only be written by customers whose vouchers were redeemed at your agency, so every rating reflects a real visit.
            </p>
          </section>

          {/* Review cards */}
          <section aria-label="Customer reviews" className="space-y-4 lg:col-span-3">
            <div className="max-h-[560px] space-y-4 overflow-y-auto pr-1 [scrollbar-width:thin]">
              {reviews.map((r) => (
                <article key={r.id} className="card-soft p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-accent text-sm font-bold text-primary" aria-hidden>
                        {r.customerName.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{r.customerName}</p>
                        <p className="text-xs text-muted-foreground">{fmtDate(r.createdAt)}</p>
                      </div>
                    </div>
                    <StarRow rating={r.rating} />
                  </div>
                  {r.title && <p className="mt-3 text-sm font-semibold text-foreground">{r.title}</p>}
                  {r.comment && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.comment}</p>}
                  <span className="mt-3 inline-flex rounded-md bg-secondary px-2 py-1 font-mono text-xs font-medium text-muted-foreground">
                    {r.bookingRef}
                  </span>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function StarRow({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`Rated ${rating.toFixed(1)} out of 5`} role="img">
      {Array.from({ length: 5 }).map((_, i) => {
        const filled = i < Math.round(rating);
        const Icon = filled ? Star : StarOutline;
        return <Icon key={i} className={cn("h-4 w-4", filled ? "fill-amber-400 text-amber-400" : "text-gray-300")} aria-hidden />;
      })}
    </span>
  );
}
