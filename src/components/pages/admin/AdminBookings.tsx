"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { PayLabels, StatusBadge } from "@/components/shared/bits";
import { DataTable, DetailRow, fmtDateTime, useDebounced, useFetch, copyToClipboard, ConfirmActionDialog } from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Search, Copy, CalendarCheck, RotateCcw, Send, Ban, CheckCircle2 } from "lucide-react";

// ─── Bookings: search, refunds and voucher ops ───────────────────────────────

interface BookingRow {
  id: string; reference: string; status: string; payRoute: string; paymentStatus: string;
  customerName: string; customerPhone: string; customerEmail: string;
  agencyName: string; offerTitle: string;
  finalAmount: number; totalCharged: number; settlementAmount: number;
  voucherCode?: string; voucherStatus?: string;
  payment: { status: string; refundAmount: number; gateway: string } | null;
  createdAt: string;
}

const BOOKING_STATUSES = [
  ["PENDING_PAYMENT", "Payment pending"],
  ["CONFIRMED", "Confirmed"],
  ["RESERVED", "Reserved"],
  ["REDEEMED", "Redeemed"],
  ["COMPLETED", "Completed"],
  ["CANCELLED", "Cancelled"],
  ["NO_SHOW", "No-show"],
  ["EXPIRED", "Expired"],
] as const;

export default function AdminBookings() {
  const [status, setStatus] = React.useState<string>("ALL");
  const [payRoute, setPayRoute] = React.useState<string>("ALL");
  const [qRaw, setQRaw] = React.useState("");
  const q = useDebounced(qRaw, 400);

  const path = React.useMemo(() => {
    const p = new URLSearchParams();
    if (status !== "ALL") p.set("status", status);
    if (payRoute !== "ALL") p.set("payRoute", payRoute);
    if (q.trim()) p.set("q", q.trim());
    const s = p.toString();
    return `/api/admin/bookings${s ? `?${s}` : ""}`;
  }, [status, payRoute, q]);

  const { data, loading, error, reload } = useFetch<{ bookings: BookingRow[] }>(path);
  const [detail, setDetail] = React.useState<BookingRow | null>(null);

  // Refund initiation dialog state
  const [refundOpen, setRefundOpen] = React.useState(false);
  const [refundAmount, setRefundAmount] = React.useState("");
  const [refundReason, setRefundReason] = React.useState("");
  const [refundBusy, setRefundBusy] = React.useState(false);

  const [completeRefundFor, setCompleteRefundFor] = React.useState<BookingRow | null>(null);
  const [resendFor, setResendFor] = React.useState<BookingRow | null>(null);

  const bookings = data?.bookings ?? [];
  const current = detail ? bookings.find((b) => b.id === detail.id) ?? detail : null;

  const canRefund = (b: BookingRow) => b.payRoute === "ONLINE" && ["PAID_ONLINE", "REFUND_INITIATED"].includes(b.paymentStatus) && b.paymentStatus !== "REFUNDED";
  const openRefundDialog = (b: BookingRow) => {
    setRefundAmount(String(b.totalCharged / 100));
    setRefundReason("");
    setRefundOpen(true);
  };

  const submitRefund = async () => {
    if (!current) return;
    const amount = Number(refundAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a valid refund amount in ₹.");
      return;
    }
    if (amount > current.totalCharged / 100) {
      toast.error("Refund amount cannot exceed the amount paid.");
      return;
    }
    if (!refundReason.trim()) {
      toast.error("A reason is required to issue a refund.");
      return;
    }
    setRefundBusy(true);
    try {
      const r = await api.post<{ message: string }>(`/api/admin/bookings/${current.id}/action`, {
        action: "REFUND_INITIATE", amount, reason: refundReason.trim(),
      });
      toast.success(r.message ?? "Refund initiated.");
      setRefundOpen(false);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRefundBusy(false);
    }
  };

  const renderRowActions = (b: BookingRow) => (
    <div className="flex flex-wrap justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      {canRefund(b) && (
        <Button size="sm" variant="outline" className="min-h-11 border-red-200 text-red-600 hover:bg-red-50" onClick={() => { setDetail(b); openRefundDialog(b); }}>
          <RotateCcw className="h-3.5 w-3.5" /> Refund
        </Button>
      )}
      {b.payRoute === "PAY_AT_AGENCY" && (
        <span className="inline-flex cursor-not-allowed items-center gap-1 text-xs text-muted-foreground" title="Pay-at-agency bookings are cancellations only">
          <Ban className="h-3.5 w-3.5" /> No online refund
        </span>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-lg sm:text-xl">Bookings</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Every booking across the platform — refunds, vouchers and payment trails.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={qRaw} onChange={(e) => setQRaw(e.target.value)} placeholder="Reference, name, phone…" className="min-h-11 pl-9" aria-label="Search bookings" />
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="min-h-11 w-full sm:w-52" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {BOOKING_STATUSES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={payRoute} onValueChange={setPayRoute}>
          <SelectTrigger className="min-h-11 w-full sm:w-52" aria-label="Filter by payment route">
            <SelectValue placeholder="All payment routes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All payment routes</SelectItem>
            <SelectItem value="ONLINE">Paid online</SelectItem>
            <SelectItem value="PAY_AT_AGENCY">Pay at agency</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        rows={bookings}
        loading={loading}
        error={error}
        onRetry={reload}
        getRowKey={(b) => b.id}
        onRowClick={(b) => setDetail(b)}
        empty={{ icon: CalendarCheck, title: "No bookings match", body: "Adjust the filters or search to see more bookings." }}
        cols={[
          {
            header: "Reference",
            cell: (b) => (
              <div>
                <p className="font-mono text-xs font-semibold text-foreground">{b.reference}</p>
                <p className="text-xs text-muted-foreground">{fmtDateTime(b.createdAt)}</p>
              </div>
            ),
          },
          {
            header: "Customer",
            cell: (b) => (
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{b.customerName}</p>
                <p className="text-xs text-muted-foreground">{b.customerPhone}</p>
              </div>
            ),
          },
          {
            header: "Agency / offer",
            cell: (b) => (
              <div className="min-w-0 max-w-56">
                <p className="truncate text-sm text-foreground">{b.agencyName}</p>
                <p className="truncate text-xs text-muted-foreground">{b.offerTitle}</p>
              </div>
            ),
          },
          {
            header: "Amounts",
            cell: (b) => (
              <div className="whitespace-nowrap text-sm">
                <p className="font-semibold text-foreground">{formatINR(b.totalCharged)}</p>
                <p className="text-xs text-muted-foreground">settle {formatINR(b.settlementAmount)}</p>
              </div>
            ),
          },
          { header: "Route", cell: (b) => <PayLabels payRoute={b.payRoute} /> },
          { header: "Booking", cell: (b) => <StatusBadge status={b.status} /> },
          { header: "Payment", cell: (b) => <StatusBadge status={b.paymentStatus} /> },
          { header: "Actions", className: "text-right", cell: renderRowActions },
        ]}
        mobile={(b) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="font-mono text-xs font-semibold text-foreground">{b.reference}</p>
              <StatusBadge status={b.status} />
            </div>
            <p className="text-sm font-medium text-foreground">{b.customerName} · {b.customerPhone}</p>
            <p className="text-xs text-muted-foreground">{b.agencyName} — {b.offerTitle}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{formatINR(b.totalCharged)} <span className="text-xs font-normal text-muted-foreground">(settle {formatINR(b.settlementAmount)})</span></span>
              <PayLabels payRoute={b.payRoute} />
            </div>
            <div className="flex items-center justify-between">
              <StatusBadge status={b.paymentStatus} />
              <span className="text-xs text-muted-foreground">{fmtDateTime(b.createdAt)}</span>
            </div>
            {renderRowActions(b)}
          </div>
        )}
      />

      {/* Detail dialog */}
      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {current && (
            <>
              <DialogHeader>
                <DialogTitle className="font-mono text-base">{current.reference}</DialogTitle>
                <DialogDescription>Booked {fmtDateTime(current.createdAt)} · {current.agencyName} — {current.offerTitle}</DialogDescription>
              </DialogHeader>

              <div>
                <DetailRow label="Customer">{current.customerName} · {current.customerPhone}</DetailRow>
                <DetailRow label="Email">{current.customerEmail}</DetailRow>
                <DetailRow label="Offer price">{formatINR(current.finalAmount)}</DetailRow>
                <DetailRow label="Total charged">{formatINR(current.totalCharged)}</DetailRow>
                <DetailRow label="Agency settlement">{formatINR(current.settlementAmount)}</DetailRow>
                <DetailRow label="Pay route">{current.payRoute === "ONLINE" ? "Paid online" : "Pay at agency"}{current.payment ? ` · ${current.payment.gateway}` : ""}</DetailRow>
                <DetailRow label="Statuses">
                  <span className="inline-flex gap-1.5"><StatusBadge status={current.status} /><StatusBadge status={current.paymentStatus} /></span>
                </DetailRow>
                {current.voucherCode && (
                  <DetailRow label={`Voucher (${(current.voucherStatus ?? "").toLowerCase()})`}>
                    <button
                      onClick={async () => { await copyToClipboard(current.voucherCode!); toast.success("Voucher code copied."); }}
                      className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 font-mono text-xs font-semibold text-foreground hover:bg-secondary/70"
                    >
                      {current.voucherCode} <Copy className="h-3 w-3" />
                    </button>
                  </DetailRow>
                )}
                {current.payment && current.payment.refundAmount > 0 && (
                  <DetailRow label="Refund">{formatINR(current.payment.refundAmount)} — {current.payment.status === "REFUND_INITIATED" ? "in progress" : "completed"}</DetailRow>
                )}
              </div>

              {/* Actions */}
              <div className="space-y-2 rounded-xl bg-secondary p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Actions</p>
                {current.payRoute === "PAY_AT_AGENCY" && (
                  <p className="text-xs text-muted-foreground">Pay-at-agency bookings are cancellations only — no online refund applies.</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {canRefund(current) && (
                    <Button variant="outline" className="min-h-11 border-red-200 text-red-600 hover:bg-red-50" onClick={() => openRefundDialog(current)}>
                      <RotateCcw className="h-4 w-4" /> Initiate refund
                    </Button>
                  )}
                  {current.paymentStatus === "REFUND_INITIATED" && (
                    <Button className="min-h-11" onClick={() => setCompleteRefundFor(current)}>
                      <CheckCircle2 className="h-4 w-4" /> Mark refund completed
                    </Button>
                  )}
                  {current.voucherStatus === "ACTIVE" && (
                    <Button variant="outline" className="min-h-11" onClick={() => setResendFor(current)}>
                      <Send className="h-4 w-4" /> Re-send voucher
                    </Button>
                  )}
                  {!canRefund(current) && current.paymentStatus !== "REFUND_INITIATED" && current.voucherStatus !== "ACTIVE" && current.payRoute !== "PAY_AT_AGENCY" && (
                    <p className="text-xs text-muted-foreground">No actions available for this booking state.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Initiate refund dialog */}
      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Initiate refund — {current?.reference}</DialogTitle>
            <DialogDescription>
              Paid {current ? formatINR(current.totalCharged) : ""} online. The customer is notified automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="refund-amount">Refund amount (₹)</Label>
              <Input
                id="refund-amount" type="number" min={1} max={current ? current.totalCharged / 100 : undefined} step="0.01"
                value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} className="min-h-11"
              />
              {current && Number(refundAmount) < current.totalCharged / 100 && (
                <p className="text-xs text-amber-700">Partial refund — the booking stays cancelled for the full amount only if the agency cancels it separately.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refund-reason">Reason <span className="text-red-600">*</span></Label>
              <Textarea
                id="refund-reason" rows={3} value={refundReason} onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Why is this refund being issued? Recorded in the audit log." className="min-h-11"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRefundOpen(false)} disabled={refundBusy}>Cancel</Button>
            <Button className="bg-red-600 text-white hover:bg-red-700" onClick={submitRefund} disabled={refundBusy}>
              {refundBusy ? "Processing…" : "Initiate refund"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete refund */}
      <ConfirmActionDialog
        open={!!completeRefundFor}
        onOpenChange={(v) => !v && setCompleteRefundFor(null)}
        title="Mark refund as completed?"
        body={`Confirm only after the money has actually reached the customer (${completeRefundFor?.payment ? formatINR(completeRefundFor.payment.refundAmount) : ""}). This closes the refund loop.`}
        confirmLabel="Refund completed"
        onConfirm={async () => {
          if (!completeRefundFor) return;
          const r = await api.post<{ message: string }>(`/api/admin/bookings/${completeRefundFor.id}/action`, { action: "REFUND_COMPLETE" });
          toast.success(r.message ?? "Refund marked complete.");
          reload();
        }}
      />

      {/* Re-send voucher */}
      <ConfirmActionDialog
        open={!!resendFor}
        onOpenChange={(v) => !v && setResendFor(null)}
        title="Re-send voucher?"
        body="A new secure voucher code is issued and the old code is invalidated. The customer receives it by email instantly."
        confirmLabel="Re-issue & send"
        onConfirm={async () => {
          if (!resendFor) return;
          const r = await api.post<{ message: string }>(`/api/admin/bookings/${resendFor.id}/action`, { action: "RESEND_VOUCHER" });
          toast.success(r.message ?? "Voucher re-sent.");
          reload();
        }}
      />
    </div>
  );
}

