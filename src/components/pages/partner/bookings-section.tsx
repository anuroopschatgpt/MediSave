"use client";

import * as React from "react";
import { CalendarCheck, Copy, CheckCircle2, Search, UserX } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api } from "@/lib/client/api";
import { formatINR } from "@/lib/money";
import { EmptyState, ErrorState, PayLabels, StatusBadge } from "@/components/shared/bits";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { LoadingCards, RedeemConfirmDialog, fmtDateTime, useAsync } from "./partner-ui";

// ─── Bookings: search + tabs, responsive table, redeem / complete / no-show ──

interface PartnerBooking {
  id: string;
  reference: string;
  status: string;
  payRoute: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  offerTitle: string;
  finalAmount: number;
  settlementAmount: number;
  voucher: { code: string; status: string; expiresAt: string } | null;
  redeemedAt: string | null;
  createdAt: string;
}

const TAB_DEFS: Array<{ value: string; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "TO_REDEEM", label: "To redeem" },
  { value: "REDEEMED", label: "Redeemed" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CLOSED", label: "Closed" },
];

const EMPTY_COPY: Record<string, { title: string; body: string }> = {
  ALL: { title: "No bookings yet", body: "Bookings for your offers will appear here in real time." },
  TO_REDEEM: { title: "Nothing to redeem", body: "When a customer arrives with an active voucher, find it here or use the Validate tool." },
  REDEEMED: { title: "No redeemed bookings", body: "Vouchers you mark redeemed will be listed here." },
  COMPLETED: { title: "No completed bookings", body: "Mark redeemed bookings as completed after the service is delivered." },
  CLOSED: { title: "No closed bookings", body: "Cancelled, no-show and unpaid bookings appear here." },
};

export default function BookingsSection() {
  const [tab, setTab] = React.useState("ALL");
  const [q, setQ] = React.useState("");
  const [debouncedQ, setDebouncedQ] = React.useState("");

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 400);
    return () => clearTimeout(t);
  }, [q]);

  const { data, loading, error, reload } = useAsync<{ bookings: PartnerBooking[] }>(
    () => api.get<{ bookings: PartnerBooking[] }>(`/api/partner/bookings?tab=${tab}&q=${encodeURIComponent(debouncedQ)}`),
    [tab, debouncedQ]
  );

  const [redeemTarget, setRedeemTarget] = React.useState<PartnerBooking | null>(null);
  const [completeTarget, setCompleteTarget] = React.useState<PartnerBooking | null>(null);
  const [noshowTarget, setNoshowTarget] = React.useState<PartnerBooking | null>(null);
  const [busy, setBusy] = React.useState(false);

  const bookings = data?.bookings ?? [];

  const postAction = async (b: PartnerBooking, action: "REDEEM" | "COMPLETE" | "NO_SHOW", note?: string) => {
    setBusy(true);
    try {
      const res = await api.post<{ success: boolean; status: string; message: string }>(`/api/partner/bookings/${b.id}/action`, {
        action, method: "CODE", ...(note ? { note } : {}),
      });
      toast.success(res.message || "Done.");
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).then(
      () => toast.success(`Copied ${code}`),
      () => toast.error("Could not copy — please copy manually.")
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-xl sm:text-2xl">Bookings</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage incoming bookings and redeem vouchers at the counter.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ref, customer or code"
            aria-label="Search bookings"
            className="h-11 rounded-full pl-10"
          />
        </div>
      </div>

      <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-700" role="note">
        Redeeming marks the voucher used — this cannot be undone.
      </p>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-2xl bg-secondary p-1.5 sm:w-auto">
          {TAB_DEFS.map((t) => (
            <TabsTrigger
              key={t.value}
              value={t.value}
              className="rounded-xl px-3.5 py-2 text-xs sm:text-sm data-[state=active]:bg-card data-[state=active]:shadow-sm"
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {loading ? (
        <LoadingCards count={3} />
      ) : error ? (
        <ErrorState body={error} onRetry={reload} />
      ) : bookings.length === 0 ? (
        <EmptyState icon={CalendarCheck} title={EMPTY_COPY[tab]?.title ?? "No bookings"} body={EMPTY_COPY[tab]?.body} />
      ) : (
        <>
          {/* Desktop table */}
          <div className="card-soft hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                  <TableHead className="rounded-tl-2xl">Reference</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Offer</TableHead>
                  <TableHead>Voucher</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="rounded-tr-2xl text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.map((b) => {
                  const canRedeem = !!b.voucher && b.voucher.status === "ACTIVE" && ["CONFIRMED", "RESERVED"].includes(b.status);
                  return (
                    <TableRow key={b.id}>
                      <TableCell className="whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-foreground">{b.reference}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{fmtDateTime(b.createdAt)}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground">{b.customerName}</p>
                        <p className="text-xs text-muted-foreground">{b.customerPhone}</p>
                      </TableCell>
                      <TableCell className="max-w-48"><p className="truncate text-sm">{b.offerTitle}</p></TableCell>
                      <TableCell>
                        {b.voucher ? (
                          <button
                            onClick={() => copyCode(b.voucher!.code)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2 py-1 font-mono text-xs font-semibold text-foreground transition hover:bg-accent"
                            aria-label={`Copy voucher code ${b.voucher.code}`}
                            title="Copy code"
                          >
                            {b.voucher.code}
                            <Copy className="h-3 w-3 opacity-60" aria-hidden />
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <PayLabels payRoute={b.payRoute} className="max-w-28" />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right text-sm font-bold text-foreground">{formatINR(b.finalAmount)}</TableCell>
                      <TableCell><StatusBadge status={b.status} /></TableCell>
                      <TableCell className="text-right">
                        <RowActions
                          booking={b}
                          canRedeem={canRedeem}
                          busy={busy}
                          onRedeem={() => setRedeemTarget(b)}
                          onComplete={() => setCompleteTarget(b)}
                          onNoShow={() => setNoshowTarget(b)}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {bookings.map((b) => {
              const canRedeem = !!b.voucher && b.voucher.status === "ACTIVE" && ["CONFIRMED", "RESERVED"].includes(b.status);
              return (
                <li key={b.id} className="card-soft p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-xs font-semibold text-foreground">{b.reference}</p>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="mt-2 text-sm font-medium text-foreground">{b.customerName}</p>
                  <p className="text-xs text-muted-foreground">{b.customerPhone}</p>
                  <p className="mt-1.5 line-clamp-1 text-sm text-muted-foreground">{b.offerTitle}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {b.voucher && (
                      <button
                        onClick={() => copyCode(b.voucher!.code)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2 py-1 font-mono text-xs font-semibold text-foreground"
                        aria-label={`Copy voucher code ${b.voucher.code}`}
                      >
                        {b.voucher.code}
                        <Copy className="h-3 w-3 opacity-60" aria-hidden />
                      </button>
                    )}
                    <PayLabels payRoute={b.payRoute} />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
                    <div>
                      <p className="text-base font-bold text-foreground">{formatINR(b.finalAmount)}</p>
                      <p className="text-xs text-muted-foreground">{fmtDateTime(b.createdAt)}</p>
                    </div>
                    <RowActions
                      booking={b}
                      canRedeem={canRedeem}
                      busy={busy}
                      onRedeem={() => setRedeemTarget(b)}
                      onComplete={() => setCompleteTarget(b)}
                      onNoShow={() => setNoshowTarget(b)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {/* Redeem confirmation (shared with Validate tool) */}
      <RedeemConfirmDialog
        open={!!redeemTarget}
        onOpenChange={(open) => !open && setRedeemTarget(null)}
        voucherCode={redeemTarget?.voucher?.code ?? ""}
        customerName={redeemTarget?.customerName ?? ""}
        offerTitle={redeemTarget?.offerTitle ?? ""}
        amountPaise={redeemTarget?.finalAmount}
        amountLabel={redeemTarget?.payRoute === "PAY_AT_AGENCY" ? "Collect from customer" : "Amount"}
        busy={busy}
        onConfirm={async () => {
          if (!redeemTarget) return;
          const target = redeemTarget;
          setRedeemTarget(null);
          await postAction(target, "REDEEM");
        }}
      />

      {/* Complete confirmation */}
      <AlertDialog open={!!completeTarget} onOpenChange={(open) => !open && setCompleteTarget(null)}>
        <AlertDialogContent className="max-w-md rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Mark booking completed?</AlertDialogTitle>
            <AlertDialogDescription>
              {completeTarget?.reference} — {completeTarget?.offerTitle}. Use this after the service has been fully delivered to the customer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-success text-white hover:bg-success/90"
              onClick={(e) => {
                e.preventDefault();
                const target = completeTarget;
                setCompleteTarget(null);
                if (target) postAction(target, "COMPLETE");
              }}
            >
              Mark completed
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* No-show confirmation */}
      <AlertDialog open={!!noshowTarget} onOpenChange={(open) => !open && setNoshowTarget(null)}>
        <AlertDialogContent className="max-w-md rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Mark as no-show?</AlertDialogTitle>
            <AlertDialogDescription>
              {noshowTarget?.reference} — {noshowTarget?.customerName} did not arrive. The voucher will be voided and the booking closed. Use only after waiting past the appointment window.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={(e) => {
                e.preventDefault();
                const target = noshowTarget;
                setNoshowTarget(null);
                if (target) postAction(target, "NO_SHOW");
              }}
            >
              Mark no-show
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RowActions({
  booking, canRedeem, busy, onRedeem, onComplete, onNoShow,
}: {
  booking: PartnerBooking;
  canRedeem: boolean;
  busy: boolean;
  onRedeem: () => void;
  onComplete: () => void;
  onNoShow: () => void;
}) {
  const readOnly = ["NO_SHOW", "CANCELLED", "EXPIRED", "PENDING_PAYMENT"].includes(booking.status);
  if (readOnly) {
    return <span className={cn("text-xs text-muted-foreground", "md:inline-block")}>Read-only</span>;
  }
  if (canRedeem) {
    return (
      <button
        onClick={onRedeem}
        disabled={busy}
        className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
      >
        Redeem
      </button>
    );
  }
  if (booking.status === "REDEEMED") {
    return (
      <div className="inline-flex flex-wrap justify-end gap-1.5">
        <button
          onClick={onComplete}
          disabled={busy}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-success/30 bg-success-soft px-3 text-xs font-semibold text-success transition hover:opacity-80 disabled:opacity-50"
        >
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Complete
        </button>
        <button
          onClick={onNoShow}
          disabled={busy}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-red-100 px-3 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
        >
          <UserX className="h-3.5 w-3.5" aria-hidden /> No-show
        </button>
      </div>
    );
  }
  return <span className="text-xs text-muted-foreground">—</span>;
}
