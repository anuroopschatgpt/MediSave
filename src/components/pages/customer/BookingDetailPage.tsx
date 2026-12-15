"use client";

import * as React from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import {
  CalendarDays, Check, ChevronLeft, CircleAlert, Clock, Copy, ExternalLink, Info, LifeBuoy, Loader2,
  MapPin, Navigation, Phone, ReceiptText, ShieldCheck, Star, Store, Wallet, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { api, ApiError } from "@/lib/client/api";
import { navigate } from "@/lib/client/router";
import { useApp } from "@/lib/client/store";
import { AddressLine, CardSkeleton, EmptyState, ErrorState, StatusBadge } from "@/components/shared/bits";
import { VoucherCard } from "@/components/shared/cards";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ReviewDialog } from "./ReviewDialog";

// ─── Booking detail: voucher, payment summary, terms, agency, cancellation ───

interface BookingDetail {
  booking: {
    id: string;
    reference: string;
    status: string;
    payRoute: string;
    paymentStatus: string;
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    visitDate: string | null;
    originalPrice: number;
    discountAmount: number;
    finalAmount: number;
    platformFee: number;
    tax: number;
    totalCharged: number;
    couponCode: string | null;
    createdAt: string;
    redeemedAt: string | null;
    completedAt: string | null;
    cancelledAt: string | null;
    cancelReason: string | null;
    cancellable: boolean;
    cancellationWindowHours: number;
    refundEligible: boolean;
  };
  agency: {
    id: string; slug: string; name: string; addressLine1: string; landmark: string | null;
    pincode: string | null; phone: string | null; city?: string | null; locality?: string | null; hours?: string | null;
  };
  offer: { id: string; title: string; expiresAt: string; inclusions: string[]; exclusions: string[]; terms: string[] };
  voucher: { code: string; status: string; expiresAt: string; redeemedAt: string | null } | null;
  payment: { gateway: string; amount: number; status: string; method: string | null; refundAmount: number | null; refundStatus: string | null; completedAt: string | null } | null;
  review: { id: string; rating: number } | null;
  viewer: { isOwner: boolean; isAgencyOwner: boolean; isAdmin: boolean };
}

type PayMethod = "UPI" | "CARD" | "NETBANKING";

const PAYMENT_BADGE: Record<string, string> = {
  CREATED: "PENDING",
  SUCCESS: "PAID",
  REFUND_INITIATED: "REFUND_INITIATED",
  REFUNDED: "REFUNDED",
};

const PAYMENT_LABEL: Record<string, string> = {
  CREATED: "Pending",
  SUCCESS: "Paid",
  REFUND_INITIATED: "Refund initiated",
  REFUNDED: "Refunded",
};

function fmtDate(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function fmtDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Exactly matches the server-side payNote template (see api/bookings POST) */
function payAtAgencyNote(finalAmountPaise: number, agencyName: string): string {
  return `You will pay ₹${(finalAmountPaise / 100).toLocaleString("en-IN")} directly to ${agencyName} when you visit. MediSave does not collect this payment.`;
}

export default function BookingDetailPage({ reference }: { reference: string }) {
  const { boot } = useApp();
  const [data, setData] = React.useState<BookingDetail | null>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "notfound" | "error">("loading");
  const [err, setErr] = React.useState("");
  const [qr, setQr] = React.useState<string | null>(null);
  const [method, setMethod] = React.useState<PayMethod>("UPI");
  const [paying, setPaying] = React.useState(false);
  const [cancelling, setCancelling] = React.useState(false);
  const [reviewOpen, setReviewOpen] = React.useState(false);

  const taxLabel = boot?.publicSettings.taxLabel ?? "GST";
  const supportEmail = boot?.publicSettings.supportEmail ?? "support@medisave.example";

  const load = React.useCallback(async () => {
    setState((s) => (s === "ready" ? "ready" : "loading"));
    setErr("");
    try {
      const d = await api.get<BookingDetail>(`/api/bookings/${reference}`);
      setData(d);
      setState("ready");
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 403)) {
        setState("notfound");
      } else {
        setErr(e instanceof Error ? e.message : "Could not load this booking.");
        setState("error");
      }
    }
  }, [reference]);

  React.useEffect(() => {
    load();
  }, [load]);

  // Real QR payload for the voucher (owner view)
  const voucherCode = data?.voucher?.code;
  React.useEffect(() => {
    if (!voucherCode) return;
    let alive = true;
    QRCode.toDataURL(voucherCode, { width: 256, margin: 1 })
      .then((url) => alive && setQr(url))
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [voucherCode]);

  async function completePayment() {
    if (!data) return;
    setPaying(true);
    try {
      await api.post("/api/payments/pay", { bookingId: data.booking.id, method });
      toast.success("Payment successful");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payment failed. Please try again.");
    } finally {
      setPaying(false);
    }
  }

  async function cancelBooking(reason?: string) {
    if (!data) return;
    setCancelling(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>(`/api/bookings/${reference}/cancel`, { reason: reason?.trim() || undefined });
      toast.success(res.message);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not cancel this booking.");
    } finally {
      setCancelling(false);
    }
  }

  if (state === "loading") {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        <CardSkeleton /><CardSkeleton /><CardSkeleton />
      </div>
    );
  }

  if (state === "notfound") {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <EmptyState
          icon={Store}
          title="Booking not found or not accessible"
          body="This booking doesn't exist, or you don't have permission to view it."
          action={
            <Button onClick={() => navigate("/account/bookings")} className="min-h-11 rounded-xl px-6">Go to my bookings</Button>
          }
        />
      </div>
    );
  }

  if (state === "error" || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <ErrorState title="Could not load this booking" body={err} onRetry={load} />
      </div>
    );
  }

  const { booking: b, agency, offer, voucher, payment, review, viewer } = data;
  const isOnline = b.payRoute === "ONLINE";
  const mapsQuery = encodeURIComponent([agency.addressLine1, agency.landmark, agency.locality, agency.city, agency.pincode].filter(Boolean).join(", "));
  const showReviewPrompt = ["REDEEMED", "COMPLETED"].includes(b.status) && !review && viewer.isOwner;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      {/* Header */}
      <button onClick={() => navigate("/account/bookings")} className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground transition hover:text-primary">
        <ChevronLeft className="h-4 w-4" /> My bookings
      </button>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="navy-heading text-xl sm:text-2xl">Booking</h1>
            <button
              onClick={() => {
                navigator.clipboard.writeText(b.reference).then(() => toast.success("Reference copied"));
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1 font-mono text-sm font-bold tracking-wide text-foreground transition hover:bg-accent"
              aria-label={`Copy booking reference ${b.reference}`}
            >
              {b.reference} <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" /> Booked on {fmtDateTime(b.createdAt)}
          </p>
        </div>
        <StatusBadge status={b.status} className="!px-3 !py-1.5 !text-xs" />
      </div>

      {/* Visit schedule chip (only when the payload carries a planned visit) */}
      {b.visitDate && (
        <p
          className="tone-success mt-4 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full px-3.5 py-2 text-xs font-semibold"
          role="status"
        >
          <CalendarDays className="h-3.5 w-3.5" />
          Visit scheduled {fmtDate(b.visitDate)}
          <span aria-hidden className="opacity-50">·</span>
          <Clock className="h-3.5 w-3.5" />
          {new Date(b.visitDate).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
        </p>
      )}

      {/* Status banners */}
      {voucher?.status === "REDEEMED" && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-success-soft px-4 py-3 text-sm font-medium text-success" role="status">
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          Voucher redeemed{b.redeemedAt ? ` on ${fmtDateTime(b.redeemedAt)}` : ""} — thanks for visiting {agency.name}!
        </p>
      )}
      {b.status === "CANCELLED" && (
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            This booking was cancelled{b.cancelledAt ? ` on ${fmtDateTime(b.cancelledAt)}` : ""}.
            {b.cancelReason ? ` Reason: ${b.cancelReason}.` : ""}
            {b.paymentStatus === "REFUND_INITIATED" || payment?.status === "REFUND_INITIATED" ? " Your refund is being processed." : ""}
          </span>
        </p>
      )}

      {/* Voucher */}
      {voucher && (
        <div className="mt-5">
          <VoucherCard
            code={voucher.code}
            reference={b.reference}
            agencyName={agency.name}
            offerTitle={offer.title}
            customerName={b.customerName}
            amount={isOnline ? b.totalCharged : b.finalAmount}
            amountLabel={isOnline ? "Amount paid" : "Pay at agency"}
            expiresAt={voucher.expiresAt}
            status={voucher.status}
            qrDataUrl={qr}
            payNote={!isOnline ? payAtAgencyNote(b.finalAmount, agency.name) : undefined}
          />
        </div>
      )}

      {/* Payment summary */}
      <div className="card-soft mt-4 p-5 sm:p-6">
        <h2 className="navy-heading flex items-center gap-2 text-lg">
          <ReceiptText className="h-5 w-5 text-primary" /> Payment summary
        </h2>
        <dl className="mt-4 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Original price</dt>
            <dd className="font-medium">{formatINR(b.originalPrice)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Discount</dt>
            <dd className="font-semibold text-success">−{formatINR(b.discountAmount)}</dd>
          </div>
          {b.couponCode && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Coupon</dt>
              <dd className="rounded-md bg-accent px-2 py-0.5 font-mono text-xs font-bold text-accent-foreground">{b.couponCode}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Final amount</dt>
            <dd className="font-semibold">{formatINR(b.finalAmount)}</dd>
          </div>
          {isOnline && b.platformFee > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Platform fee</dt>
              <dd className="font-medium">{formatINR(b.platformFee)}</dd>
            </div>
          )}
          {isOnline && b.tax > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{taxLabel} on platform fee</dt>
              <dd className="font-medium">{formatINR(b.tax)}</dd>
            </div>
          )}
          <Separator className="my-1" />
          {isOnline ? (
            <div className="flex items-baseline justify-between">
              <dt className="font-bold text-foreground">Total paid</dt>
              <dd className="text-xl font-bold text-primary">{formatINR(b.totalCharged)}</dd>
            </div>
          ) : (
            <div className="flex items-baseline justify-between">
              <dt className="font-bold text-foreground">Payable at agency</dt>
              <dd className="text-xl font-bold text-primary">{formatINR(b.finalAmount)}</dd>
            </div>
          )}
        </dl>

        {/* Payment meta */}
        {payment && (
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-secondary/70 px-4 py-3 text-sm">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" /> {payment.gateway} {payment.method ? `· ${payment.method.replace("_", " ")}` : ""}
            </span>
            <span className="flex items-center gap-1.5">
              <StatusBadge status={PAYMENT_BADGE[payment.status] ?? payment.status} />
            </span>
            {payment.completedAt && <span className="text-xs text-muted-foreground">Paid on {fmtDateTime(payment.completedAt)}</span>}
          </div>
        )}

        {/* Refund info */}
        {payment?.refundStatus === "INITIATED" && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-700" role="status">
            <Info className="h-4 w-4 shrink-0" /> Refund initiated — {formatINR(payment.refundAmount ?? payment.amount)} will reflect in your original payment method in 5–7 business days.
          </p>
        )}
        {payment?.refundStatus === "COMPLETED" && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-success-soft px-3.5 py-2.5 text-sm font-medium text-success" role="status">
            <Check className="h-4 w-4 shrink-0" /> Refunded {formatINR(payment.refundAmount ?? payment.amount)} to your original payment method.
          </p>
        )}

        {!isOnline && b.status !== "CANCELLED" && (
          <p className="mt-3 rounded-xl bg-blue-50 px-3.5 py-2.5 text-xs leading-relaxed text-blue-800" role="note">
            {payAtAgencyNote(b.finalAmount, agency.name)}
          </p>
        )}
      </div>

      {/* Complete pending payment */}
      {b.status === "PENDING_PAYMENT" && viewer.isOwner && (
        <div className="card-soft mt-4 border-amber-200 p-5 sm:p-6">
          <h2 className="navy-heading flex items-center gap-2 text-lg">
            <Wallet className="h-5 w-5 text-amber-600" /> Complete your payment
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your booking is held but the voucher is issued only after payment of {formatINR(b.totalCharged)}.
          </p>
          <RadioGroup value={method} onValueChange={(v) => setMethod(v as PayMethod)} className="mt-4 grid gap-2 sm:grid-cols-3">
            {(
              [
                { key: "UPI", label: "UPI", icon: Wallet },
                { key: "CARD", label: "Card", icon: ReceiptText },
                { key: "NETBANKING", label: "Netbanking", icon: ShieldCheck },
              ] as const
            ).map((m) => (
              <Label
                key={m.key}
                htmlFor={`bd-pm-${m.key}`}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-semibold transition",
                  method === m.key ? "border-primary bg-accent/50 text-primary" : "border-border bg-white text-muted-foreground hover:border-primary/40"
                )}
              >
                <RadioGroupItem id={`bd-pm-${m.key}`} value={m.key} className="sr-only" />
                <m.icon className="h-4 w-4" /> {m.label}
              </Label>
            ))}
          </RadioGroup>
          <Button onClick={completePayment} disabled={paying} className="mt-4 min-h-12 w-full rounded-xl text-base font-semibold sm:w-auto sm:px-8">
            {paying ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Processing…</> : <>Pay {formatINR(b.totalCharged)} securely</>}
          </Button>
        </div>
      )}

      {/* Offer & terms */}
      <div className="card-soft mt-4 p-5 sm:p-6">
        <h2 className="navy-heading text-lg">{offer.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Offer valid till {fmtDate(offer.expiresAt)}
          {b.visitDate ? ` · Planned visit: ${fmtDate(b.visitDate)}` : ""}
        </p>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          {offer.inclusions.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold text-success">What's included</p>
              <ul className="space-y-1.5">
                {offer.inclusions.map((t, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {t}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {offer.exclusions.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold text-red-600">Not included</p>
              <ul className="space-y-1.5">
                {offer.exclusions.map((t, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-red-500" /> {t}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {offer.terms.length > 0 && (
          <>
            <Separator className="my-4" />
            <p className="mb-2 text-sm font-semibold text-foreground">Terms of use</p>
            <ul className="list-decimal space-y-1 pl-4 text-sm text-muted-foreground">
              {offer.terms.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Agency */}
      <div className="card-soft mt-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="navy-heading flex items-center gap-2 text-lg">
              <Store className="h-5 w-5 text-primary" /> {agency.name}
            </h2>
            <div className="mt-2">
              <AddressLine addressLine1={agency.addressLine1} landmark={agency.landmark} locality={agency.locality ?? undefined} city={agency.city ?? undefined} pincode={agency.pincode} />
            </div>
            {agency.hours && <p className="mt-1.5 text-xs text-muted-foreground">Hours: {agency.hours}</p>}
            {agency.phone && (
              <a href={`tel:${agency.phone.replace(/\s/g, "")}`} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                <Phone className="h-4 w-4" /> {agency.phone}
              </a>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-4 text-sm font-semibold text-foreground transition hover:border-primary/40 hover:text-primary"
            >
              <Navigation className="h-4 w-4" /> Get directions <ExternalLink className="h-3 w-3 opacity-60" />
            </a>
            <Button variant="outline" onClick={() => navigate(`/agency/${agency.slug}`)} className="min-h-11 rounded-xl">
              <MapPin className="h-4 w-4" /> View agency page
            </Button>
          </div>
        </div>
      </div>

      {/* Cancellation */}
      {b.cancellable && (
        <div className="card-soft mt-4 p-5 sm:p-6">
          <h2 className="navy-heading text-lg">Cancellation</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Free cancellation up to {b.cancellationWindowHours} hours before voucher expiry.{" "}
            {b.refundEligible
              ? "Online payments are refunded to the original payment method in 5–7 business days."
              : "Pay-at-agency reservations are cancellations only — MediSave does not collect the agency payment."}
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" disabled={cancelling} className="mt-4 min-h-12 rounded-xl border-red-200 px-6 font-semibold text-red-600 hover:bg-red-50 hover:text-red-700">
                {cancelling ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <X className="h-4 w-4" />} Cancel booking
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="max-w-md rounded-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
                <AlertDialogDescription>
                  {b.refundEligible
                    ? `Your payment of ${formatINR(b.totalCharged)} will be refunded to the original payment method in 5–7 business days.`
                    : "Your reservation will be released. MediSave has not collected any payment for this booking."}{" "}
                  This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <CancelForm onCancel={cancelBooking} cancelling={cancelling} />
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}

      {/* Review prompt */}
      {showReviewPrompt && (
        <div className="card-soft mt-4 flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent">
              <Star className="h-5 w-5 text-primary" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">How was your visit to {agency.name}?</p>
              <p className="mt-0.5 text-sm text-muted-foreground">Your rating helps other members choose with confidence.</p>
            </div>
          </div>
          <Button onClick={() => setReviewOpen(true)} className="min-h-11 rounded-xl px-5 font-semibold">
            Rate your experience
          </Button>
        </div>
      )}
      {review && (
        <div className="card-soft mt-4 flex items-center gap-3 p-5">
          <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
          <p className="text-sm font-medium text-foreground">You rated this visit {review.rating}/5 — thank you!</p>
        </div>
      )}

      <ReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        reference={b.reference}
        agencyName={agency.name}
        onSubmitted={load}
      />

      {/* Help strip */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-border bg-secondary/60 px-5 py-4">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          <LifeBuoy className="h-4.5 w-4.5 text-primary" /> Need help with this booking?
        </p>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <a href={`mailto:${supportEmail}`} className="min-h-11 font-semibold text-primary hover:underline">{supportEmail}</a>
          <button onClick={() => navigate("/legal/contact")} className="min-h-11 font-semibold text-primary hover:underline">Contact support</button>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        MediSave does not provide medical advice or emergency services.
      </p>
    </div>
  );
}

function CancelForm({ onCancel, cancelling }: { onCancel: (reason?: string) => void; cancelling: boolean }) {
  const [reason, setReason] = React.useState("");
  return (
    <div>
      <Label htmlFor="cancel-reason" className="text-sm">Reason (optional)</Label>
      <Textarea
        id="cancel-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={3}
        maxLength={300}
        placeholder="e.g. Plans changed, booked elsewhere…"
        className="mt-1.5 rounded-xl"
      />
      <AlertDialogFooter className="mt-4 gap-2">
        <AlertDialogCancel disabled={cancelling} className="min-h-11 rounded-xl">Keep booking</AlertDialogCancel>
        <AlertDialogAction
          disabled={cancelling}
          onClick={(e) => {
            e.preventDefault();
            onCancel(reason);
          }}
          className="min-h-11 rounded-xl bg-red-600 text-white hover:bg-red-700"
        >
          {cancelling ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null} Yes, cancel booking
        </AlertDialogAction>
      </AlertDialogFooter>
    </div>
  );
}
