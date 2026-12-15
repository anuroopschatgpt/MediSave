"use client";

import * as React from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { CalendarDays, CalendarPlus, Check, Clock, MapPin, Printer, Search, Store, Wallet } from "lucide-react";
import { api } from "@/lib/client/api";
import { navigate } from "@/lib/client/router";
import { CardSkeleton, EmptyState, ErrorState, StatusBadge } from "@/components/shared/bits";
import { VoucherCard } from "@/components/shared/cards";
import { Button } from "@/components/ui/button";

// ─── Booking success: confirmation + live voucher with real QR ───────────────

interface BookingDetail {
  booking: {
    reference: string;
    status: string;
    payRoute: string;
    paymentStatus: string;
    customerName: string;
    customerEmail: string;
    visitDate: string | null;
    finalAmount: number;
    totalCharged: number;
    createdAt: string;
  };
  agency: { id: string; slug: string; name: string; locality?: string | null; city?: string | null };
  offer: { title: string; expiresAt: string };
  voucher: { code: string; status: string; expiresAt: string } | null;
  payment: { gateway: string; amount: number; status: string; method: string | null } | null;
  viewer: { isOwner: boolean };
}

/** Exactly matches the server-side payNote template (see api/bookings POST) */
function payAtAgencyNote(finalAmountPaise: number, agencyName: string): string {
  return `You will pay ₹${(finalAmountPaise / 100).toLocaleString("en-IN")} directly to ${agencyName} when you visit. MediSave does not collect this payment.`;
}

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "Payment pending",
  PAID_ONLINE: "Paid online",
  PAY_AT_AGENCY: "Pay at agency",
  REFUND_INITIATED: "Refund initiated",
  REFUNDED: "Refunded",
};

function fmtChipDate(d: Date): string {
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function fmtChipTime(d: Date): string {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

function escapeIcs(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function icsStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

/** Decorative convenience: a calendar file for the visit slot (or the voucher validity window) */
function buildIcs(opts: {
  reference: string;
  offerTitle: string;
  agencyName: string;
  voucherCode?: string;
  visitISO: string | null;
  validFrom: Date;
  validTo: Date;
}): string {
  const { reference, offerTitle, agencyName, voucherCode, visitISO, validFrom, validTo } = opts;
  const dtEndExclusive = new Date(validTo.getFullYear(), validTo.getMonth(), validTo.getDate() + 1);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MediSave//Appointment//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${reference}@medisave.example`,
    `DTSTAMP:${icsStamp(new Date())}`,
    visitISO
      ? `DTSTART:${icsStamp(new Date(visitISO))}`
      : `DTSTART;VALUE=DATE:${icsDay(validFrom)}`,
    visitISO
      ? `DTEND:${icsStamp(new Date(new Date(visitISO).getTime() + 30 * 60000))}`
      : `DTEND;VALUE=DATE:${icsDay(dtEndExclusive)}`,
    `SUMMARY:${escapeIcs(`MediSave visit — ${offerTitle}`)}`,
    `LOCATION:${escapeIcs(agencyName)}`,
    `DESCRIPTION:${escapeIcs(
      voucherCode
        ? `Voucher ${voucherCode} · Booking ${reference} — show the QR code at the counter. Booked via MediSave.`
        : `Booking ${reference} — show the voucher at the counter. Booked via MediSave.`
    )}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.join("\r\n");
}

function downloadIcs(ics: string, reference: string) {
  const href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
  const a = document.createElement("a");
  a.href = href;
  a.download = `medisave-${reference}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export default function BookingSuccessPage({ reference }: { reference: string }) {
  const [data, setData] = React.useState<BookingDetail | null>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading");
  const [err, setErr] = React.useState("");
  const [qr, setQr] = React.useState<string | null>(null);

  async function load() {
    setState("loading");
    setErr("");
    try {
      const d = await api.get<BookingDetail>(`/api/bookings/${reference}`);
      setData(d);
      setState("ready");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load this booking.");
      setState("error");
    }
  }

  React.useEffect(() => {
    load();
  }, [reference]);

  // Real QR payload for the voucher code
  React.useEffect(() => {
    const code = data?.voucher?.code;
    if (!code) return;
    let alive = true;
    QRCode.toDataURL(code, { width: 256, margin: 1 })
      .then((url) => {
        if (alive) setQr(url);
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [data?.voucher?.code]);

  if (state === "loading") {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (state === "error" || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <ErrorState title="Could not load your booking" body={err} onRetry={load} />
      </div>
    );
  }

  const { booking, agency, offer, voucher } = data;

  if (booking.status === "PENDING_PAYMENT") {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <EmptyState
          icon={Wallet}
          title="Payment pending"
          body="Your booking is held but the voucher is issued only after payment is completed."
          action={
            <Button onClick={() => navigate(`/booking/${reference}`)} className="min-h-12 rounded-full px-6">
              Complete payment
            </Button>
          }
        />
      </div>
    );
  }

  if (booking.status === "CANCELLED" || booking.status === "EXPIRED") {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <EmptyState
          icon={booking.status === "CANCELLED" ? Store : Wallet}
          title={booking.status === "CANCELLED" ? "This booking was cancelled" : "This voucher has expired"}
          body={
            booking.status === "CANCELLED"
              ? "This reservation is no longer active. You can browse and rebook the offer anytime."
              : "The validity window for this offer has passed. Explore current offers near you."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => navigate(`/booking/${reference}`)} variant="outline" className="min-h-12 rounded-full px-6">
                View booking
              </Button>
              <Button onClick={() => navigate("/search")} className="min-h-12 rounded-full px-6">
                Browse offers
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const isOnline = booking.payRoute === "ONLINE";
  const amount = isOnline ? booking.totalCharged : booking.finalAmount;
  const amountLabel = isOnline ? "Amount paid" : "Pay at agency";
  const payNote = !isOnline ? payAtAgencyNote(booking.finalAmount, agency.name) : undefined;

  const visitISO = booking.visitDate;
  const visitAt = visitISO ? new Date(visitISO) : null;
  const validFrom = new Date(booking.createdAt);
  const validTo = new Date(voucher?.expiresAt ?? offer.expiresAt);
  const placeLine = [agency.name, agency.locality ?? agency.city].filter(Boolean).join(" · ");

  function addToCalendar() {
    const ics = buildIcs({
      reference: booking.reference,
      offerTitle: offer.title,
      agencyName: agency.name,
      voucherCode: voucher?.code,
      visitISO,
      validFrom,
      validTo,
    });
    downloadIcs(ics, booking.reference);
    toast.success("Calendar file downloaded");
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      {/* Success header — momentum spring on the check (true celebratory pop) */}
      <div className="flex flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", bounce: 0.18, duration: 0.5 }}
          className="grid h-20 w-20 place-items-center rounded-full bg-success-soft"
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary shadow-[0_8px_18px_-8px_rgba(14,110,74,0.7)]">
            <Check className="h-6 w-6 text-white" strokeWidth={3} aria-hidden />
          </span>
        </motion.div>
        <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }}>
          <h1 className="navy-heading mt-4 text-2xl sm:text-3xl">{isOnline ? "Appointment Booked!" : "Reservation confirmed!"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Your booking with {agency.name} is confirmed.</p>
        </motion.div>
      </div>

      {/* Details card (storyboard 12: date/time + place rows) */}
      <div className="card-soft mt-6 space-y-3 p-4 sm:p-5">
        {visitAt && (
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent">
              <CalendarDays className="h-5 w-5 text-primary" />
            </span>
            <div>
              <p className="text-sm font-bold text-foreground">{fmtChipDate(visitAt)}</p>
              <p className="text-xs text-muted-foreground">{fmtChipTime(visitAt)}</p>
            </div>
          </div>
        )}
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent">
            <MapPin className="h-5 w-5 text-primary" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">{agency.name}</p>
            <p className="truncate text-xs text-muted-foreground">{[agency.locality, agency.city].filter(Boolean).join(", ")}</p>
          </div>
        </div>
      </div>

      {/* Voucher with real QR */}
      {voucher && (
        <motion.div initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }} className="mt-4">
          <VoucherCard
            code={voucher.code}
            reference={booking.reference}
            agencyName={agency.name}
            offerTitle={offer.title}
            customerName={booking.customerName}
            amount={amount}
            amountLabel={amountLabel}
            expiresAt={voucher.expiresAt}
            status={voucher.status}
            qrDataUrl={qr}
            payNote={payNote}
          />
        </motion.div>
      )}

      {/* Booking info rows */}
      <div className="card-soft mt-4 p-5">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Booking status</dt>
            <dd className="mt-1"><StatusBadge status={booking.status} /></dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Payment</dt>
            <dd className="mt-1 font-semibold text-foreground">{PAYMENT_STATUS_LABEL[booking.paymentStatus] ?? booking.paymentStatus}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Validity</dt>
            <dd className="mt-1 font-semibold text-foreground">
              Visit anytime before {new Date(offer.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
            </dd>
          </div>
        </dl>
      </div>

      {/* Actions — storyboard pills: ink calendar + ghost details, secondary row */}
      <div className="mt-4 grid gap-2">
        <Button
          onClick={addToCalendar}
          className="pressable min-h-12 rounded-full bg-ink font-semibold text-white hover:bg-ink/90"
        >
          <CalendarPlus className="h-4 w-4" /> Add to Calendar
        </Button>
        <Button
          onClick={() => navigate(`/booking/${reference}`)}
          variant="outline"
          className="pressable min-h-12 rounded-full border-2 font-semibold"
        >
          View Details
        </Button>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          <Button onClick={() => window.print()} variant="outline" className="pressable min-h-11 rounded-full font-semibold">
            <Printer className="h-4 w-4" /> Print voucher
          </Button>
          <Button onClick={() => navigate("/search")} variant="outline" className="pressable min-h-11 rounded-full font-semibold">
            <Search className="h-4 w-4" /> Browse more offers
          </Button>
        </div>
      </div>

      {/* Next steps */}
      <div className="card-soft mt-6 p-5 sm:p-6">
        <h2 className="navy-heading text-lg font-bold">What happens next</h2>
        <ol className="mt-4 space-y-4">
          {[
            { title: "Show your voucher at the agency counter", body: "Open this page or your bookings and show the QR code — no printout needed." },
            { title: "The agency verifies & redeems your voucher", body: `They'll confirm the code ${voucher ? voucher.code : ""} against your booking ${booking.reference}.` },
            { title: "Rate your experience afterwards", body: "After your visit you can leave a rating to help other members." },
          ].map((s, i) => (
            <li key={i} className="flex items-start gap-3.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-primary">{i + 1}</span>
              <span>
                <span className="block text-sm font-semibold text-foreground">{s.title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{s.body}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-5 rounded-xl bg-success-soft px-3.5 py-3 text-xs leading-relaxed text-success">
          A confirmation has been sent to {booking.customerEmail}. Can't find it? Check your spam folder or{" "}
          <button onClick={() => navigate("/legal/contact")} className="font-semibold underline underline-offset-2">contact support</button>.
        </p>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Keep your voucher private — anyone with the code could redeem it. MediSave does not provide medical advice or emergency services.
      </p>
    </div>
  );
}
