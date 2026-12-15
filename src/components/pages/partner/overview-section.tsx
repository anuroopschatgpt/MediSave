"use client";

import {
  CalendarCheck, CheckCircle2, Circle, Download, Eye, Landmark, RefreshCcw, Tags, Wallet, ArrowRight,
} from "lucide-react";
import { api } from "@/lib/client/api";
import { formatINR } from "@/lib/money";
import { EmptyState, ErrorState, RatingStars, StatusBadge } from "@/components/shared/bits";
import { MetricCard, LoadingCards, fmtDate, useAsync } from "./partner-ui";

// ─── Overview: metrics, onboarding checklist, recent bookings, quick actions ──

interface OverviewData {
  agency: {
    name: string; status: string; verified: boolean; ratingAvg: number; ratingCount: number;
    categoryName: string | null; cityName: string | null; localityName: string | null;
  };
  metrics: {
    views: number; totalBookings: number; activeBookings: number; redemptions: number;
    redemptionRate: number; cancellations: number; onlineRevenue: number; pendingPayout: number;
    paidPayouts: number; activeOffers: number;
  };
  checklist: Array<{ key: string; label: string; done: boolean }>;
  recentBookings: Array<{
    reference: string; status: string; payRoute: string; paymentStatus: string;
    customerName: string; offerTitle: string; finalAmount: number; createdAt: string;
  }>;
}

export default function OverviewSection({ goTo }: { goTo: (section: string) => void }) {
  const { data, loading, error, reload } = useAsync<OverviewData>(
    () => api.get<OverviewData>("/api/partner/overview"),
    []
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card-soft h-24 animate-pulse p-4" />
          ))}
        </div>
        <LoadingCards count={2} />
      </div>
    );
  }
  if (error || !data) return <ErrorState body={error ?? undefined} onRetry={reload} />;

  const { metrics, checklist, recentBookings } = data;
  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-5">
      {/* Metric cards */}
      <section aria-label="Key metrics">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <MetricCard icon={Eye} label="Views" value={metrics.views.toLocaleString("en-IN")} hint="Your agency page" />
          <MetricCard icon={CalendarCheck} label="Total bookings" value={metrics.totalBookings.toLocaleString("en-IN")} hint={`${metrics.activeBookings} active`} />
          <MetricCard icon={RefreshCcw} label="Redemption rate" value={`${metrics.redemptionRate}%`} hint={`${metrics.redemptions} redeemed`} />
          <MetricCard icon={Landmark} label="Online revenue" value={formatINR(metrics.onlineRevenue)} hint="Collected via MediSave" />
          <MetricCard icon={Wallet} label="Pending payout" value={formatINR(metrics.pendingPayout)} hint="Awaiting release" />
          <MetricCard icon={Tags} label="Active offers" value={metrics.activeOffers.toLocaleString("en-IN")} hint="Live right now" />
        </div>
      </section>

      {/* Quick actions */}
      <section aria-label="Quick actions" className="flex flex-wrap gap-2.5">
        <button
          onClick={() => goTo("offers")}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          <Tags className="h-4 w-4" aria-hidden /> Create offer
        </button>
        <button
          onClick={() => goTo("validate")}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition hover:bg-accent"
        >
          Validate a voucher
        </button>
        <a
          href="/api/partner/reports?type=bookings"
          download
          className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition hover:bg-accent"
        >
          <Download className="h-4 w-4" aria-hidden /> Download bookings CSV
        </a>
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Onboarding checklist */}
        <section aria-label="Onboarding checklist" className="card-soft p-4 sm:p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="navy-heading text-base sm:text-lg">Setup checklist</h2>
            <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">
              {doneCount}/{checklist.length} done
            </span>
          </div>
          <div className="mt-3" role="progressbar" aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={checklist.length} aria-label="Setup progress">
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-success transition-all"
                style={{ width: `${checklist.length ? Math.round((doneCount / checklist.length) * 100) : 0}%` }}
              />
            </div>
          </div>
          <ul className="mt-4 space-y-2.5">
            {checklist.map((item) => (
              <li key={item.key} className="flex items-center gap-2.5">
                {item.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-label="Completed" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-muted-foreground/50" aria-label="Not done yet" />
                )}
                <span className={`text-sm ${item.done ? "text-muted-foreground line-through decoration-border" : "font-medium text-foreground"}`}>
                  {item.label}
                </span>
                {!item.done && item.key === "profile" && (
                  <button onClick={() => goTo("profile")} className="ml-auto inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline">
                    Go <ArrowRight className="h-3 w-3" aria-hidden />
                  </button>
                )}
                {!item.done && item.key === "offers" && (
                  <button onClick={() => goTo("offers")} className="ml-auto inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline">
                    Go <ArrowRight className="h-3 w-3" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Recent bookings */}
        <section aria-label="Recent bookings" className="card-soft p-4 sm:p-5 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="navy-heading text-base sm:text-lg">Recent bookings</h2>
            <button onClick={() => goTo("bookings")} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              View all <ArrowRight className="h-3 w-3" aria-hidden />
            </button>
          </div>
          {recentBookings.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No bookings yet"
              body="Bookings appear here as soon as customers purchase your offers."
              action={
                <button onClick={() => goTo("offers")} className="mt-1 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                  Publish an offer
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-border/70">
              {recentBookings.map((b) => (
                <li key={b.reference} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">{b.reference}</span>
                      <StatusBadge status={b.status} />
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {b.customerName} · {b.offerTitle}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-foreground">{formatINR(b.finalAmount)}</p>
                    <p className="text-xs text-muted-foreground">{fmtDate(b.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-center justify-between rounded-xl bg-secondary px-3.5 py-2.5">
            <span className="text-xs text-muted-foreground">Customer rating</span>
            <RatingStars value={data.agency.ratingAvg} count={data.agency.ratingCount} />
          </div>
        </section>
      </div>
    </div>
  );
}
