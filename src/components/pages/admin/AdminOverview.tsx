"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { formatINR } from "@/lib/money";
import { useApp } from "@/lib/client/store";
import { StatusBadge, EmptyState, ErrorState } from "@/components/shared/bits";
import { KpiCard, useFetch, fmtDate } from "./admin-shared";
import { cn } from "@/lib/utils";
import {
  IndianRupee, Percent, CalendarCheck, Users, Wallet, Building2, RefreshCw,
  TrendingUp, BadgeCheck, CreditCard, Store, Zap, Clock,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";

// ─── Overview: platform KPIs, payment split, 14-day trend, queues ───────────

interface OverviewData {
  metrics: {
    revenue: number; commission: number; bookings: number;
    onlineBookings: number; payAtAgencyBookings: number;
    paymentSplit: { online: number; payAtAgency: number };
    redemptions: number; redemptionRate: number;
    cancellations: number; cancellationRate: number; customers: number;
  };
  agencies: { byStatus: Record<string, number>; pending: number; active: number };
  offers: { byStatus: Record<string, number> };
  payouts: { pending: number; paid: number };
  topAgencies: Array<{ id: string; name: string; slug: string; bookings: number }>;
  topOffers: Array<{ id: string; title: string; agency: { name: string }; bookings: number }>;
  trend: Array<{ date: string; count: number; revenue: number }>;
}

const LAST_RUN_KEY = "ms_admin_automation_lastrun";

/** Read the chart colours from the design tokens so theming/rebrand propagates (Finding 36) */
function useChartColors() {
  return React.useMemo(() => {
    const fallback = { bar: "#177a8a", area: "#0d8a5f", gold: "#d9a800", grid: "#e5eaf0" };
    if (typeof window === "undefined") return fallback;
    try {
      const s = getComputedStyle(document.documentElement);
      const read = (name: string, fb: string) => {
        const v = s.getPropertyValue(name).trim();
        return v ? v : fb;
      };
      return {
        bar: read("--chart-2", fallback.bar),
        area: read("--chart-1", fallback.area),
        gold: read("--chart-4", fallback.gold),
        grid: read("--border", fallback.grid),
      };
    } catch {
      return fallback;
    }
  }, []);
}

export default function AdminOverview() {
  const { data, loading, error, reload } = useFetch<OverviewData>("/api/admin/overview");
  const { refreshBoot } = useApp();

  // ── Scheduled automations runner ──
  const [running, setRunning] = React.useState(false);
  const [lastRun, setLastRun] = React.useState<{ at: string; vouchers: number; payouts: boolean } | null>(null);
  const runAutomations = React.useCallback(async (silent = false) => {
    setRunning(true);
    try {
      const r = await api.post<{ voucherReminders: number; payoutReminders: boolean }>("/api/admin/overview");
      const at = new Date().toISOString();
      setLastRun({ at, vouchers: r.voucherReminders, payouts: r.payoutReminders });
      window.localStorage.setItem(LAST_RUN_KEY, JSON.stringify({ at, vouchers: r.voucherReminders, payouts: r.payoutReminders }));
      if (!silent) {
        toast.success(
          `${r.voucherReminders} voucher reminder${r.voucherReminders === 1 ? "" : "s"} sent · payout reminders: ${r.payoutReminders ? "yes" : "no"}`
        );
      }
    } catch (e) {
      if (!silent) toast.error((e as Error).message || "Could not run automations.");
    } finally {
      setRunning(false);
    }
  }, []);

  React.useEffect(() => {
    const saved = window.localStorage.getItem(LAST_RUN_KEY);
    if (saved) {
      try {
        setLastRun(JSON.parse(saved));
      } catch { /* ignore */ }
    }
    // Run once on mount, then every 15 minutes
    runAutomations(true);
    const t = setInterval(() => runAutomations(true), 15 * 60 * 1000);
    return () => clearInterval(t);
  }, [runAutomations]);

  const m = data?.metrics;
  const colors = useChartColors();
  const trendData = (data?.trend ?? []).map((d) => ({ ...d, revenueInr: Math.round(d.revenue / 100) }));
  const peak = React.useMemo(() => {
    const t = data?.trend ?? [];
    if (t.length === 0) return { label: "—", count: 0 };
    const best = t.reduce((a, b) => (b.count > a.count ? b : a), t[0]);
    return { label: best.date, count: best.count };
  }, [data?.trend]);

  if (error) return <ErrorState body={error} onRetry={reload} />;

  const splitOnline = m && m.paymentSplit.online + m.paymentSplit.payAtAgency > 0
    ? Math.round((m.paymentSplit.online / (m.paymentSplit.online + m.paymentSplit.payAtAgency)) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-lg sm:text-xl">Platform overview</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Live marketplace health — bookings, revenue and moderation queues.</p>
        </div>
        <button
          onClick={() => { reload(); refreshBoot().catch(() => null); }}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
        </button>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="card-soft h-24 animate-pulse p-5" />)}
        </div>
      ) : !m ? null : (
        <>
          {/* KPI grid */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <KpiCard label="Revenue (online)" value={formatINR(m.revenue)} icon={IndianRupee} tone="teal" sub={`${m.onlineBookings} online bookings`} />
            <KpiCard label="Commission earned" value={formatINR(m.commission)} icon={Percent} tone="green" sub="Platform share of online bookings" />
            <KpiCard label="Bookings" value={m.bookings} icon={CalendarCheck} sub={`${m.payAtAgencyBookings} pay-at-agency`} />
            <KpiCard label="Redemption rate" value={`${m.redemptionRate}%`} icon={BadgeCheck} tone="green" sub={`${m.redemptions} vouchers redeemed`} />
            <KpiCard label="Cancellation rate" value={`${m.cancellationRate}%`} icon={TrendingUp} tone={m.cancellationRate > 15 ? "red" : "amber"} sub={`${m.cancellations} cancelled / no-show`} />
            <KpiCard label="Customers" value={m.customers} icon={Users} />
            <KpiCard label="Pending payouts" value={formatINR(data!.payouts.pending)} icon={Wallet} tone={data!.payouts.pending > 0 ? "amber" : "default"} sub={`${formatINR(data!.payouts.paid)} paid out`} />
            <KpiCard label="Active agencies" value={data!.agencies.active} icon={Building2} tone="teal" sub={data!.agencies.pending > 0 ? `${data!.agencies.pending} awaiting review` : "No pending reviews"} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* 14-day trend */}
            <div className="card-soft p-4 sm:p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Bookings & revenue — last 14 days</h3>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" /> daily</span>
              </div>
              {/* Non-visual summary of the chart's key facts (Finding 37) */}
              <p className="sr-only">
                Chart of bookings and online revenue over the last 14 days. Peak day {peak.label} with {peak.count} bookings;
                14-day totals: {m.bookings} bookings and {formatINR(m.revenue)} revenue. Full data available via CSV export.
              </p>
              <div className="mb-1 flex justify-between px-1 text-xs font-medium text-muted-foreground" aria-hidden>
                <span>Bars — bookings</span>
                <span>Line — revenue (₹)</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={trendData} margin={{ top: 4, right: 4, bottom: 0, left: -8 }} aria-hidden>
                    <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="left" tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
                    <Tooltip
                      formatter={(value, name) => (name === "Revenue (₹)" ? [`₹${Number(value).toLocaleString("en-IN")}`, name] : [value, name])}
                      contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {/* Two distinct hues from the chart token ramp so series don't blur together (Finding 36) */}
                    <Bar yAxisId="left" dataKey="count" name="Bookings" fill={colors.bar} radius={[4, 4, 0, 0]} maxBarSize={18} />
                    <Area yAxisId="right" type="monotone" dataKey="revenueInr" name="Revenue (₹)" stroke={colors.area} strokeWidth={2} fill={colors.area} fillOpacity={0.12} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-4">
              {/* Payment method split */}
              <div className="card-soft p-4 sm:p-5">
                <h3 className="text-sm font-semibold text-foreground">Payment method split</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">All bookings by payment route</p>
                <div className="mt-4 flex items-center gap-2 text-sm">
                  <CreditCard className="h-4 w-4 text-primary" />
                  <span className="flex-1">Pay online</span>
                  <span className="font-semibold">{m.paymentSplit.online}</span>
                  <span className="w-9 text-right text-xs text-muted-foreground">{splitOnline}%</span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-sm">
                  <Store className="h-4 w-4 text-amber-600" />
                  <span className="flex-1">Pay at agency</span>
                  <span className="font-semibold">{m.paymentSplit.payAtAgency}</span>
                  <span className="w-9 text-right text-xs text-muted-foreground">{100 - splitOnline}%</span>
                </div>
                <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-secondary" role="img" aria-label={`Online ${splitOnline}%, pay at agency ${100 - splitOnline}%`}>
                  {/* Token ramp: teal (online) vs softened gold (pay at agency) — Finding 39 */}
                  <div className="bg-primary" style={{ width: `${splitOnline}%` }} />
                  <div style={{ width: `${100 - splitOnline}%`, background: colors.gold }} />
                </div>
              </div>

              {/* Scheduled automations */}
              <div className="card-soft p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent">
                    <Zap className="h-4.5 w-4.5 text-primary" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-foreground">Scheduled automations</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Voucher-expiry reminders and payout reminders run automatically (every 15 min while this page is open).
                    </p>
                    {lastRun && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Last run: {fmtDate(lastRun.at)} · {lastRun.vouchers} voucher reminder{lastRun.vouchers === 1 ? "" : "s"} · payout reminders: {lastRun.payouts ? "sent" : "none due"}
                      </p>
                    )}
                    <button
                      onClick={() => runAutomations(false)}
                      disabled={running}
                      className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                    >
                      <RefreshCw className={cn("h-4 w-4", running && "animate-spin")} />
                      {running ? "Running…" : "Run due automations now"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Top lists + status snapshots */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card-soft p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-foreground">Top 5 agencies by bookings</h3>
              <ol className="mt-3 space-y-2.5">
                {(data?.topAgencies ?? []).map((a, i) => (
                  <li key={a.id ?? i} className="flex items-center gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{a.name ?? "—"}</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-foreground">{a.bookings} bookings</span>
                  </li>
                ))}
                {!loading && !(data?.topAgencies ?? []).length && <p className="text-sm text-muted-foreground">No bookings yet.</p>}
              </ol>
            </div>
            <div className="card-soft p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-foreground">Top 5 offers by bookings</h3>
              <ol className="mt-3 space-y-2.5">
                {(data?.topOffers ?? []).map((o, i) => (
                  <li key={o.id ?? i} className="flex items-center gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {o.title ?? "—"}
                      <span className="block text-xs font-normal text-muted-foreground">{o.agency?.name}</span>
                    </span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-foreground">{o.bookings} bookings</span>
                  </li>
                ))}
                {!loading && !(data?.topOffers ?? []).length && <p className="text-sm text-muted-foreground">No bookings yet.</p>}
              </ol>
            </div>
          </div>

          {/* Status snapshots */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card-soft p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Agency status snapshot</h3>
                {(data?.agencies.pending ?? 0) > 0 && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                    {data!.agencies.pending} awaiting review
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {Object.entries(data?.agencies.byStatus ?? {}).map(([s, n]) => (
                  <span key={s} className="inline-flex items-center gap-1.5"><StatusBadge status={s} /><span className="text-sm font-semibold text-foreground">{n}</span></span>
                ))}
                {!loading && !Object.keys(data?.agencies.byStatus ?? {}).length && <span className="text-sm text-muted-foreground">No agencies yet.</span>}
              </div>
            </div>
            <div className="card-soft p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-foreground">Offer status snapshot</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {Object.entries(data?.offers.byStatus ?? {}).map(([s, n]) => (
                  <span key={s} className="inline-flex items-center gap-1.5"><StatusBadge status={s} /><span className="text-sm font-semibold text-foreground">{n}</span></span>
                ))}
                {!loading && !Object.keys(data?.offers.byStatus ?? {}).length && <span className="text-sm text-muted-foreground">No offers yet.</span>}
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && !error && !data && <EmptyState title="No metrics yet" body="Platform metrics appear once bookings start flowing." />}
    </div>
  );
}
