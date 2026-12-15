"use client";

import { Download, Info, Wallet, Landmark, CalendarClock } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatINR } from "@/lib/money";
import { EmptyState, ErrorState, StatusBadge } from "@/components/shared/bits";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { MetricCard, LoadingCards, fmtDate, useAsync } from "./partner-ui";

// ─── Payouts: summary, pending settlement ledger, payout history ─────────────

interface PayoutRow {
  id: string;
  reference: string;
  grossAmount: number;
  commissionAmount: number;
  tdsAmount: number;
  netAmount: number;
  status: string;
  periodStart: string | null;
  periodEnd: string | null;
  scheduledDate: string | null;
  paidAt: string | null;
  paymentRef: string | null;
  notes: string | null;
  bookingCount: number;
}

interface LedgerRow {
  reference: string;
  settlementAmount: number;
  status: string;
  redeemedAt: string | null;
  createdAt: string;
}

interface PayoutsData {
  payouts: PayoutRow[];
  ledger: LedgerRow[];
  pendingBalance: number;
  lifetimePaid: number;
}

export default function PayoutsSection() {
  const { data, loading, error, reload } = useAsync<PayoutsData>(
    () => api.get<PayoutsData>("/api/partner/payouts"),
    []
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card-soft h-24 animate-pulse p-4" />
          ))}
        </div>
        <LoadingCards count={2} />
      </div>
    );
  }
  if (error || !data) return <ErrorState body={error ?? undefined} onRetry={reload} />;

  const nextScheduled = data.payouts.find((p) => p.status !== "PAID")?.scheduledDate ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-xl sm:text-2xl">Payouts</h2>
          <p className="mt-1 text-sm text-muted-foreground">Settlements for online bookings, after platform commission.</p>
        </div>
        <a
          href="/api/partner/reports?type=payouts"
          download
          className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition hover:bg-accent"
        >
          <Download className="h-4 w-4" aria-hidden /> Payouts CSV
        </a>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <MetricCard icon={Wallet} label="Pending balance" value={formatINR(data.pendingBalance)} hint="Eligible for next payout" />
        <MetricCard icon={Landmark} label="Lifetime paid" value={formatINR(data.lifetimePaid)} hint="Released to your bank" />
        <MetricCard
          icon={CalendarClock}
          label="Next scheduled date"
          value={nextScheduled ? fmtDate(nextScheduled) : "—"}
          hint={data.payouts.some((p) => p.status !== "PAID") ? "Per platform schedule" : "No scheduled payouts"}
        />
      </div>

      {/* Info card */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3.5">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden />
        <p className="text-sm leading-relaxed text-blue-900/90">
          Online bookings settle after redemption, minus the platform commission. Payouts are released by MediSave admin per the
          configured schedule — you'll see each settlement move from the pending ledger below into your payout history once released.
        </p>
      </div>

      {/* Pending settlement ledger */}
      <section aria-label="Pending settlement ledger" className="card-soft p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="navy-heading text-base sm:text-lg">Pending settlements</h3>
          <span className="text-xs text-muted-foreground">{data.ledger.length} booking{data.ledger.length === 1 ? "" : "s"}</span>
        </div>
        {data.ledger.length === 0 ? (
          <p className="rounded-xl bg-secondary px-4 py-6 text-center text-sm text-muted-foreground">
            Nothing pending right now — settlements appear here after vouchers are redeemed.
          </p>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                    <TableHead className="rounded-tl-2xl">Reference</TableHead>
                    <TableHead>Redeemed on</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="rounded-tr-2xl text-right">Settlement amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.ledger.map((l) => (
                    <TableRow key={l.reference}>
                      <TableCell className="font-mono text-xs font-semibold text-foreground">{l.reference}</TableCell>
                      <TableCell className="text-sm">{fmtDate(l.redeemedAt ?? l.createdAt)}</TableCell>
                      <TableCell><StatusBadge status={l.status} /></TableCell>
                      <TableCell className="text-right text-sm font-bold text-foreground">{formatINR(l.settlementAmount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {/* Mobile cards */}
            <ul className="space-y-2 md:hidden">
              {data.ledger.map((l) => (
                <li key={l.reference} className="flex items-center justify-between gap-2 rounded-xl bg-secondary/70 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold text-foreground">{l.reference}</p>
                    <p className="text-xs text-muted-foreground">{fmtDate(l.redeemedAt ?? l.createdAt)} · {l.status.replaceAll("_", " ").toLowerCase()}</p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-foreground">{formatINR(l.settlementAmount)}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Payout history */}
      <section aria-label="Payout history" className="card-soft p-4 sm:p-5">
        <h3 className="navy-heading mb-3 text-base sm:text-lg">Payout history</h3>
        {data.payouts.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No payouts yet"
            body="Your first payout will appear here once released by MediSave after the settlement period."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                  <TableHead className="rounded-tl-2xl">Payout</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="rounded-tr-2xl">Dates & ref</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.payouts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <p className="font-mono text-xs font-semibold text-foreground">{p.reference}</p>
                      <p className="text-xs text-muted-foreground">{p.bookingCount} booking{p.bookingCount === 1 ? "" : "s"}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">
                      {p.periodStart ? `${fmtDate(p.periodStart)} – ${fmtDate(p.periodEnd)}` : "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right text-sm">{formatINR(p.grossAmount)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right text-sm text-muted-foreground">-{formatINR(p.commissionAmount)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right text-sm font-bold text-foreground">{formatINR(p.netAmount)}</TableCell>
                    <TableCell><StatusBadge status={p.status} /></TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {p.paidAt ? `Paid ${fmtDate(p.paidAt)}` : p.scheduledDate ? `Scheduled ${fmtDate(p.scheduledDate)}` : "—"}
                      {p.paymentRef && <span className="block font-mono text-xs">{p.paymentRef}</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
