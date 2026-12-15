"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  BadgePercent, CalendarDays, Check, ChevronLeft, ChevronRight, CircleAlert, Clock, CreditCard, Info, Landmark,
  Loader2, Lock, PartyPopper, ShieldCheck, Smartphone, Wallet, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { api, ApiError } from "@/lib/client/api";
import { navigate } from "@/lib/client/router";
import { useApp } from "@/lib/client/store";
import {
  DiscountBadge, ErrorState, PayLabels, VerifiedBadge, RatingStars, CardSkeleton, EmptyState,
} from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";

// ─── Checkout: 4-step booking wizard (Review → Details → Payment → Confirm) ──

interface OfferDetail {
  offer: {
    id: string;
    title: string;
    description: string | null;
    originalPrice: number;
    discountedPrice: number;
    discountPct: number;
    payRoute: string;
    dailyCap: number | null;
    combinable: boolean;
    expiresAt: string;
    inclusions: string[];
    exclusions: string[];
    terms: string[];
    blackoutDates: string[];
  };
  agency: {
    id: string;
    slug: string;
    name: string;
    verified: boolean;
    ratingAvg: number;
    ratingCount: number;
    coverTheme: string;
    logoText: string | null;
    locality?: { name: string } | null;
    city?: { name: string } | null;
    category?: { name: string; icon: string } | null;
  };
  expired: boolean;
}

interface BookingBreakdown {
  originalPrice: number;
  discountAmount: number;
  finalAmount: number;
  platformFee: number;
  tax: number;
  totalCharged: number;
  bookingFee: number;
  taxLabel: string;
}

type PayRoute = "ONLINE" | "PAY_AT_AGENCY";
type PayMethod = "UPI" | "CARD" | "NETBANKING";

const STEPS = ["Review", "Your details", "Payment", "Confirm"] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[6-9]\d{9}$/;

function normalisePhone(raw: string): string {
  return raw.replace(/[\s-]/g, "").replace(/^\+91/, "").replace(/^91(?=\d{10}$)/, "");
}

function fmtDate(iso: string | Date): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function fmtVisitDay(d: Date): string {
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// Visit slots: 09:00 AM – 05:30 PM in 30-minute steps ("HH:MM" 24h keys)
const TIME_SLOTS: string[] = [];
for (let m = 9 * 60; m <= 17 * 60 + 30; m += 30) {
  TIME_SLOTS.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
}

function fmtSlot12(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

function buildVisitISO(date: Date, time: string): string {
  const [h, m] = time.split(":").map(Number);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m).toISOString();
}

/** Compact inline month calendar — no dependencies (storyboard date picker) */
function VisitDatePicker({
  visitDate, onPickDate,
}: {
  visitDate: Date | null;
  onPickDate: (d: Date) => void;
}) {
  const today = startOfDay(new Date());
  const maxDay = startOfDay(new Date(today.getTime() + 60 * 86400000));
  const [view, setView] = React.useState(() => {
    const base = startOfDay(visitDate ?? new Date());
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const monthStart = new Date(view.getFullYear(), view.getMonth(), 1);
  const monthEnd = new Date(view.getFullYear(), view.getMonth() + 1, 0);
  const canPrev = monthStart > new Date(today.getFullYear(), today.getMonth(), 1);
  const canNext = monthEnd < new Date(maxDay.getFullYear(), maxDay.getMonth(), 1);
  const firstWeekday = monthStart.getDay();
  const days: Date[] = [];
  for (let d = 1; d <= monthEnd.getDate(); d++) days.push(new Date(view.getFullYear(), view.getMonth(), d));
  const cells: Array<Date | null> = [...Array<null>(firstWeekday), ...days];

  return (
    <div className="mt-4 rounded-2xl border border-border/70 bg-white p-3.5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => canPrev && setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
          disabled={!canPrev}
          aria-label="Previous month"
          className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition enabled:hover:bg-secondary enabled:hover:text-foreground disabled:opacity-30"
        >
          <ChevronLeft className="h-4.5 w-4.5" />
        </button>
        <p className="text-sm font-bold text-foreground" aria-live="polite">
          {view.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </p>
        <button
          type="button"
          onClick={() => canNext && setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
          disabled={!canNext}
          aria-label="Next month"
          className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition enabled:hover:bg-secondary enabled:hover:text-foreground disabled:opacity-30"
        >
          <ChevronRight className="h-4.5 w-4.5" />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center" aria-hidden>
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d} className="py-1 text-xs font-medium text-muted-foreground">{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <span key={`x-${i}`} aria-hidden />;
          const disabled = d < today || d > maxDay;
          const selected = !!visitDate && sameDay(d, visitDate);
          const isToday = sameDay(d, today);
          return (
            <button
              key={d.toISOString()}
              type="button"
              disabled={disabled}
              aria-label={fmtVisitDay(d)}
              aria-pressed={selected}
              onClick={() => onPickDate(d)}
              className={cn(
                "mx-auto grid h-10 w-10 place-items-center rounded-full text-sm transition",
                selected && "bg-primary font-bold text-primary-foreground shadow-[0_6px_14px_-6px_rgba(18,144,95,0.7)]",
                !selected && isToday && "border border-primary/50 font-semibold text-primary",
                !selected && !isToday && !disabled && "text-ink hover:bg-accent",
                disabled && "cursor-not-allowed text-muted-foreground/40"
              )}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">Today up to the next 60 days</p>
    </div>
  );
}

/** Exactly matches the server-side payNote template (see api/bookings POST) */
function payAtAgencyNote(finalAmountPaise: number, agencyName: string): string {
  return `You will pay ₹${(finalAmountPaise / 100).toLocaleString("en-IN")} directly to ${agencyName} when you visit. MediSave does not collect this payment.`;
}

export default function CheckoutPage({ offerId, walkinSlug }: { offerId: string; walkinSlug?: string }) {
  const { ready, user, boot } = useApp();
  const isWalkin = !!walkinSlug;

  const [data, setData] = React.useState<OfferDetail | null>(null);
  // Walk-in bill-discount mode: the agency's predetermined % is applied to the ENTERED bill amount
  const [walkin, setWalkin] = React.useState<{ slug: string; name: string; verified: boolean; ratingAvg: number; ratingCount: number; logoText: string | null; locality: string | null; category: string | null; billDiscountPct: number } | null>(null);
  const [billAmount, setBillAmount] = React.useState(""); // rupees as typed (Swiggy Dineout style)
  const [loadState, setLoadState] = React.useState<"loading" | "ready" | "gone" | "error">("loading");
  const [loadErr, setLoadErr] = React.useState("");

  const [step, setStep] = React.useState(1);
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [remindConsent, setRemindConsent] = React.useState(false);
  const [detailErrors, setDetailErrors] = React.useState<{ name?: string; phone?: string; email?: string }>({});
  const [reminding, setReminding] = React.useState(false);

  const [payRoute, setPayRoute] = React.useState<PayRoute | null>(null);
  // Optional visit slot (date + 30-min time) — sent as an ISO `visitDate` string
  const [visitDate, setVisitDate] = React.useState<Date | null>(null);
  const [visitTime, setVisitTime] = React.useState<string | null>(null);
  const [agree, setAgree] = React.useState(false);

  const [creating, setCreating] = React.useState(false);
  // Fee preview comes from the platform's public rate configuration (bootstrap),
  // so the step-4 total is exact BEFORE payment — never a surprise (Finding 21).
  const [feePreview, setFeePreview] = React.useState<{ platformFee: number; tax: number; bookingFee: number }>({ platformFee: 0, tax: 0, bookingFee: 0 });
  // Server-validated quote: the same itemisation /api/bookings will charge
  const [quote, setQuote] = React.useState<{ finalAmount: number; totalCharged: number } | null>(null);
  const [quoting, setQuoting] = React.useState(false);
  const [paySheet, setPaySheet] = React.useState<{ open: boolean; bookingId: string; reference: string; orderId: string; amount: number; gateway: string } | null>(null);
  const [method, setMethod] = React.useState<PayMethod>("UPI");
  const [paying, setPaying] = React.useState(false);

  const taxLabel = boot?.publicSettings.taxLabel ?? "GST";
  const sandboxMode = (boot?.publicSettings as { gatewayMode?: string } | undefined)?.gatewayMode !== "LIVE";

  // Compute the fee preview as soon as the offer and the rate config are known
  React.useEffect(() => {
    const ps = boot?.publicSettings as { platformFeePaise?: number; taxPct?: number; bookingFeePaise?: number } | undefined;
    if (!ps) return;
    const platformFee = ps.platformFeePaise ?? 0;
    setFeePreview({
      platformFee,
      tax: Math.round((platformFee * (ps.taxPct ?? 0)) / 100),
      bookingFee: ps.bookingFeePaise ?? 0,
    });
  }, [boot?.publicSettings]);

  // Re-quote whenever the bill amount or payment route changes (Finding 22).
  // Both modes are bill-discount flows: the server applies the predetermined %
  // (agency walk-in %, or the offer's %) to the entered bill amount.
  const billPaise = React.useMemo(() => {
    const n = Number(billAmount);
    return Number.isFinite(n) && n >= 100 ? Math.round(n * 100) : null;
  }, [billAmount]);

  React.useEffect(() => {
    if (billPaise == null) {
      setQuote(null);
      return;
    }
    if (isWalkin ? !walkin : !data?.offer) return;
    let alive = true;
    setQuoting(true);
    api
      .post<{ breakdown: { finalAmount: number; totalCharged: number } }>("/api/bookings/quote", {
        ...(isWalkin && walkin ? { agencySlug: walkin.slug } : { offerId: data!.offer!.id }),
        billAmountPaise: billPaise,
        payRoute: payRoute ?? "ONLINE",
      })
      .then((q) => {
        if (alive) setQuote({ finalAmount: q.breakdown.finalAmount, totalCharged: q.breakdown.totalCharged });
      })
      .catch(() => {
        if (alive) setQuote(null);
      })
      .finally(() => {
        if (alive) setQuoting(false);
      });
    return () => {
      alive = false;
    };
  }, [isWalkin, walkin, billPaise, data?.offer, payRoute]);

  // Prefill contact details from the session user
  React.useEffect(() => {
    if (user) {
      setName((v) => v || user.name || "");
      setPhone((v) => v || normalisePhone(user.phone || ""));
      setEmail((v) => v || user.email || "");
    }
  }, [user]);

  async function load() {
    setLoadState("loading");
    setLoadErr("");
    if (isWalkin && walkinSlug) {
      try {
        const d = await api.get<{ agency: { slug: string; name: string; verified: boolean; ratingAvg: number; ratingCount: number; logoText: string | null; billDiscountPct: number | null; locality?: { name: string } | null; category?: { name: string } | null } }>(`/api/public/agencies/${walkinSlug}`);
        if (!d.agency.billDiscountPct) {
          setLoadErr("This agency does not offer a walk-in bill discount.");
          setLoadState("error");
          return;
        }
        setWalkin({
          slug: d.agency.slug,
          name: d.agency.name,
          verified: d.agency.verified,
          ratingAvg: d.agency.ratingAvg,
          ratingCount: d.agency.ratingCount,
          logoText: d.agency.logoText,
          locality: d.agency.locality?.name ?? null,
          category: d.agency.category?.name ?? null,
          billDiscountPct: d.agency.billDiscountPct,
        });
        setPayRoute("ONLINE");
        setLoadState("ready");
      } catch (e) {
        setLoadErr(e instanceof Error ? e.message : "Could not load this agency.");
        setLoadState("error");
      }
      return;
    }
    try {
      const d = await api.get<OfferDetail>(`/api/public/offers/${offerId}`);
      if (d.expired) {
        setLoadState("gone");
        return;
      }
      setData(d);
      setPayRoute(d.offer.payRoute === "PAY_AT_AGENCY" ? "PAY_AT_AGENCY" : "ONLINE");
      setLoadState("ready");
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 410)) setLoadState("gone");
      else {
        setLoadErr(e instanceof Error ? e.message : "Could not load this offer.");
        setLoadState("error");
      }
    }
  }

  React.useEffect(() => {
    if (ready) load();
  }, [ready, offerId, walkinSlug]);

  // Move focus to the step heading on step change (Finding 23)
  React.useEffect(() => {
    const el = document.getElementById("checkout-step-heading");
    el?.focus({ preventScroll: true });
  }, [step, loadState]);

  // ── Sign-in guard (page.tsx normally guards; be safe) ───────────────────────
  if (ready && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:py-24">
        <EmptyState
          icon={Lock}
          title="Sign in to continue booking"
          body="You need a MediSave account to book this offer. It only takes a minute."
          action={
            <Button onClick={() => navigate(`/signin?next=${encodeURIComponent(`/checkout/${offerId}`)}`)} className="min-h-12 rounded-xl px-6 text-base">
              Sign in to continue
            </Button>
          }
        />
      </div>
    );
  }

  if (loadState === "loading") {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (loadState === "gone") {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <ErrorState
          title="This offer is no longer available"
          body="It may have expired or been removed by the agency. Explore other verified offers near you."
        />
        <div className="mt-5 text-center">
          <Button onClick={() => navigate("/search")} variant="outline" className="min-h-12 rounded-xl px-6">
            Browse offers
          </Button>
        </div>
      </div>
    );
  }

  if (loadState === "error" || (!data && !walkin)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <ErrorState title="Could not load checkout" body={loadErr} onRetry={load} />
      </div>
    );
  }

  const { offer, agency } = data ?? {
    offer: {
      id: "walkin", title: "Walk-in Bill Discount", description: "", originalPrice: 0, discountedPrice: 0,
      discountPct: walkin?.billDiscountPct ?? 0, payRoute: "BOTH", dailyCap: null, combinable: false,
      expiresAt: "", inclusions: [], exclusions: [], terms: [], blackoutDates: [],
    },
    agency: {
      id: "walkin", slug: walkin?.slug ?? "", name: walkin?.name ?? "", verified: walkin?.verified ?? true,
      ratingAvg: walkin?.ratingAvg ?? 0, ratingCount: walkin?.ratingCount ?? 0, coverTheme: "emerald",
      logoText: walkin?.logoText ?? null, locality: walkin?.locality ? { name: walkin.locality } : null,
      city: { name: "Bangalore" }, category: walkin?.category ? { name: walkin.category, icon: "stethoscope" } : null,
    },
    expired: false,
  } as OfferDetail;
  const onlineAllowed = offer.payRoute === "ONLINE" || offer.payRoute === "BOTH";
  const agencyAllowed = offer.payRoute === "PAY_AT_AGENCY" || offer.payRoute === "BOTH";

  function validateField(field: "name" | "phone" | "email"): boolean {
    const e: { name?: string; phone?: string; email?: string } = { ...detailErrors };
    if (field === "name") {
      if (name.trim().length < 2) e.name = "Please enter the name for this booking.";
      else delete e.name;
    }
    if (field === "phone") {
      if (!PHONE_RE.test(normalisePhone(phone))) e.phone = "Enter a valid 10-digit Indian mobile number starting with 6–9.";
      else delete e.phone;
    }
    if (field === "email") {
      if (!EMAIL_RE.test(email.trim())) e.email = "Enter a valid email address.";
      else delete e.email;
    }
    setDetailErrors(e);
    return !e[field];
  }

  function validateDetails(): boolean {
    const e: { name?: string; phone?: string; email?: string } = {};
    if (name.trim().length < 2) e.name = "Please enter the name for this booking.";
    if (!PHONE_RE.test(normalisePhone(phone))) e.phone = "Enter a valid 10-digit Indian mobile number starting with 6–9.";
    if (!EMAIL_RE.test(email.trim())) e.email = "Enter a valid email address.";
    setDetailErrors(e);
    return Object.keys(e).length === 0;
  }

  async function saveAndRemind() {
    if (!validateDetails()) return;
    setReminding(true);
    try {
      await api.post("/api/abandoned", {
        offerId: offer.id,
        stepReached: 2,
        name: name.trim(),
        email: email.trim(),
        phone: normalisePhone(phone),
        consent: remindConsent,
      });
      toast.success("We'll remind you to complete this booking");
      navigate("/");
    } catch {
      toast.error("Could not save your reminder. Please try again.");
    } finally {
      setReminding(false);
    }
  }

  async function confirmBooking() {
    if (!payRoute) {
      toast.error("Choose a payment method first.");
      setStep(3);
      return;
    }
    if (billPaise == null) {
      toast.error("Enter your bill amount first.");
      setStep(1);
      return;
    }
    setCreating(true);
    try {
      const res = await api.post<{
        booking: { id: string; reference: string; payNote?: string };
        payment?: { id: string; gatewayOrderId: string; amount: number; gateway: string };
        breakdown: BookingBreakdown;
      }>("/api/bookings", {
        // Both modes are bill-discount flows: the server applies the
        // predetermined % (agency walk-in % or the offer's %) to the entered
        // bill amount — the discounted final is what gets charged/reserved.
        ...(isWalkin && walkin
          ? { agencySlug: walkin.slug, billAmountPaise: billPaise }
          : { offerId: offer.id, billAmountPaise: billPaise }),
        payRoute,
        customerName: name.trim(),
        customerPhone: normalisePhone(phone),
        customerEmail: email.trim(),
        ...(visitDate && visitTime ? { visitDate: buildVisitISO(visitDate, visitTime) } : {}),
      });

      if (payRoute === "ONLINE" && res.payment) {
        // Reconcile the preview with the authoritative server breakdown
        setFeePreview((f) => ({ ...f, platformFee: res.breakdown?.platformFee ?? 0, tax: res.breakdown?.tax ?? 0 }));
        setPaySheet({
          open: true,
          bookingId: res.booking.id,
          reference: res.booking.reference,
          orderId: res.payment.gatewayOrderId,
          amount: res.payment.amount,
          gateway: res.payment.gateway,
        });
      } else {
        toast.success("Reservation confirmed");
        navigate(`/booking-success/${res.booking.reference}`, { replace: true });
      }
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 401) {
          toast.error("Your session expired. Please sign in again.");
          navigate(`/signin?next=${encodeURIComponent(isWalkin ? `/checkout/bill/${walkinSlug}` : `/checkout/${offerId}`)}`);
          return;
        }
        toast.error(e.message);
      } else {
        toast.error("Could not create your booking. Please try again.");
      }
    } finally {
      setCreating(false);
    }
  }

  async function payNow() {
    if (!paySheet) return;
    setPaying(true);
    try {
      await api.post<{ success: boolean; message: string }>("/api/payments/pay", {
        bookingId: paySheet.bookingId,
        method,
      });
      toast.success("Payment successful");
      navigate(`/booking-success/${paySheet.reference}`, { replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payment failed. No money has left your account in sandbox mode.");
    } finally {
      setPaying(false);
    }
  }

  // Live discount preview — mirrors the server quote (deterministic % × entered
  // bill). Same math for both modes: walk-in uses the agency %, offer mode the
  // offer's predetermined %.
  const discountPct = isWalkin ? walkin?.billDiscountPct ?? 0 : offer.discountPct;
  const billPreview = billPaise != null && discountPct > 0 ? Math.round((billPaise * discountPct) / 100) : 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      {/* Header + stepper */}
      <div className="mb-6">
        <button
          onClick={() => navigate(isWalkin ? `/agency/${walkinSlug}` : `/agency/${agency.slug}?offer=${offer.id}`)}
          className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground transition hover:text-primary"
        >
          <ChevronLeft className="h-4 w-4" /> {isWalkin ? "Back to agency" : "Back to offer"}
        </button>
        <h1 className="navy-heading text-2xl">Complete your booking</h1>
        <ol className="mt-5 flex items-center" aria-label="Checkout progress">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const done = step > n;
            const current = step === n;
            return (
              <li key={label} className={cn("flex items-center", i < STEPS.length - 1 && "flex-1")}>
                <div className="flex flex-col items-center gap-1">
                  <span
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full text-xs font-bold transition",
                      done && "bg-primary text-primary-foreground",
                      current && "border-2 border-primary bg-white text-primary",
                      !done && !current && "border border-border bg-white text-muted-foreground"
                    )}
                  >
                    {done ? <Check className="h-4 w-4" /> : n}
                  </span>
                  <span className={cn("hidden text-xs font-medium sm:block", current ? "text-foreground" : "text-muted-foreground")}>
                    {label}
                  </span>
                  <span className={cn("text-xs font-medium sm:hidden", current ? "text-foreground" : "text-transparent")}>{label}</span>
                </div>
                {i < STEPS.length - 1 && <div className={cn("mx-2 mb-0 h-0.5 flex-1 rounded sm:mb-5", done ? "bg-primary" : "bg-border")} aria-hidden />}
              </li>
            );
          })}
        </ol>
      </div>

      {/* ── Step 1 (walk-in bill discount): Swiggy Dineout-style bill entry ── */}
      {step === 1 && isWalkin && (
        <div className="space-y-4">
          <div className="card-soft p-5 sm:p-6">
            <h2 id="checkout-step-heading" tabIndex={-1} className="navy-heading text-lg font-bold outline-none">
              Enter your bill amount
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Flat {walkin?.billDiscountPct}% off is applied on your total bill at {agency.name}.
            </p>

            {/* Large centered amount field (Swiggy Dineout pattern) */}
            <div className={cn(
              "mt-5 flex items-center justify-center gap-1 rounded-2xl border-2 bg-secondary px-4 py-5 transition",
              billAmount && billPaise == null ? "border-red-300" : "border-border focus-within:border-primary"
            )}>
              <span className="text-3xl font-semibold text-muted-foreground">₹</span>
              <input
                type="number"
                inputMode="decimal"
                min={100}
                step={1}
                aria-label="Bill amount in rupees"
                placeholder="0"
                value={billAmount}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
                  setBillAmount(v);
                }}
                className="w-full max-w-[240px] bg-transparent text-center text-4xl font-bold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/40"
              />
            </div>
            {billAmount && billPaise == null && (
              <p role="alert" className="mt-2 text-center text-xs font-medium text-red-600">Enter a bill amount of at least ₹100.</p>
            )}

            {/* Quick amounts */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {[500, 1000, 2000, 5000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setBillAmount(String(v))}
                  className={cn(
                    "pressable min-h-10 rounded-full px-4 text-sm font-semibold transition",
                    Number(billAmount) === v ? "bg-primary text-primary-foreground shadow-sm" : "bg-secondary text-secondary-foreground hover:bg-accent"
                  )}
                >
                  ₹{v.toLocaleString("en-IN")}
                </button>
              ))}
            </div>

            {/* Live savings preview (crystal-glass card) */}
            <div className="glass-card mt-5 rounded-2xl p-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Your bill amount</dt>
                  <dd className="font-semibold text-foreground">{billPaise != null ? formatINR(billPaise) : "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <BadgePercent className="h-3.5 w-3.5 text-success" />
                    Walk-in discount ({walkin?.billDiscountPct}%)
                  </dt>
                  <dd className="font-semibold text-success" aria-live="polite">{billPaise != null ? `−${formatINR(billPreview)}` : "—"}</dd>
                </div>
                <Separator className="my-1" />
                <div className="flex items-baseline justify-between">
                  <dt className="font-bold text-foreground">Final amount to pay</dt>
                  <dd className="text-xl font-bold text-success" aria-live="polite">
                    {billPaise != null ? formatINR(billPaise - billPreview) : "—"}
                  </dd>
                </div>
              </dl>
              <p className="mt-2.5 text-[0.6875rem] leading-relaxed text-muted-foreground">
                The discount is applicable on the bill amount. Every visit at {agency.name} gets the same predetermined {walkin?.billDiscountPct}% — show your voucher before the bill is settled.
              </p>
            </div>
          </div>

          <div className="card-soft p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <DiscountBadge pct={walkin?.billDiscountPct ?? 0} />
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                <BadgePercent className="h-3 w-3" /> Applicable on bill amount
              </span>
            </div>
            <h2 className="navy-heading mt-3 text-lg font-bold leading-snug outline-none sm:text-xl">Walk-in Bill Discount</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-xs font-bold text-primary">{agency.logoText ?? "MS"}</span>
              <span className="text-sm font-semibold text-foreground">{agency.name}</span>
              <VerifiedBadge verified={agency.verified} />
              <RatingStars value={agency.ratingAvg} count={agency.ratingCount} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {[agency.category?.name, agency.locality?.name ?? agency.city?.name].filter(Boolean).join(" · ")}
            </p>
          </div>

          <StepActions
            onNext={() => (billPaise != null ? setStep(2) : toast.error("Enter your bill amount to continue."))}
            nextLabel={billPaise != null ? `Continue — you pay ${formatINR((quote?.finalAmount ?? billPaise - billPreview))}` : "Continue"}
            hint="No payment is taken on this step."
          />
        </div>
      )}

      {/* ── Step 1: Select date & time first (storyboard S11 calendar), then review ── */}
      {step === 1 && !isWalkin && (
        <div className="space-y-4">
          <div className="card-soft p-5 sm:p-6">
            <h2 id="checkout-step-heading" tabIndex={-1} className="navy-heading text-lg font-bold outline-none">Select date &amp; time</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Pick a visit slot for {agency.name} — or stay flexible.</p>

            <VisitDatePicker
              visitDate={visitDate}
              onPickDate={(d) => {
                setVisitDate(d);
                if (!visitTime) setVisitTime("09:00");
              }}
            />

            <p className="mb-2 mt-5 text-sm font-bold text-ink">Select Time</p>
            <div role="radiogroup" aria-label="Preferred visit time" className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {TIME_SLOTS.map((t) => {
                const selected = visitTime === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setVisitTime(t);
                      if (!visitDate) setVisitDate(startOfDay(new Date()));
                    }}
                    className={cn(
                      "min-h-11 rounded-full px-1 text-xs font-semibold transition sm:text-sm",
                      selected ? "bg-primary text-primary-foreground shadow-sm" : "bg-secondary text-secondary-foreground hover:bg-accent"
                    )}
                  >
                    {fmtSlot12(t)}
                  </button>
                );
              })}
            </div>

            {visitDate && visitTime && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-secondary px-3.5 py-3" role="status" aria-label="Selected visit slot">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" /> {fmtVisitDay(visitDate)} · {fmtSlot12(visitTime)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setVisitDate(null);
                    setVisitTime(null);
                  }}
                  className="ml-auto min-h-11 rounded-full px-3 text-sm font-semibold text-primary transition hover:underline"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <div className="card-soft p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <PayLabels payRoute={offer.payRoute} />
              <DiscountBadge pct={offer.discountPct} />
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                <BadgePercent className="h-3 w-3" /> Applicable on bill amount
              </span>
            </div>
            <h2 id="checkout-step-heading" tabIndex={-1} className="navy-heading mt-3 text-lg font-bold leading-snug outline-none sm:text-xl">{offer.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-xs font-bold text-primary">{agency.logoText ?? "MS"}</span>
              <span className="text-sm font-semibold text-foreground">{agency.name}</span>
              <VerifiedBadge verified={agency.verified} />
              <RatingStars value={agency.ratingAvg} count={agency.ratingCount} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {[agency.category?.name, agency.locality?.name ?? agency.city?.name].filter(Boolean).join(" · ")}
            </p>

            <Separator className="my-4" />

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-2xl font-bold text-success">{offer.discountPct}% off</span>
                  <span className="text-xs font-medium text-muted-foreground">with this offer</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Enter your bill amount below — the {offer.discountPct}% discount is applied automatically.</p>
              </div>
              <div className="rounded-xl bg-secondary px-3.5 py-2 text-xs">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" /> Valid till {fmtDate(offer.expiresAt)}
                </p>
              </div>
            </div>

            {offer.inclusions.length > 0 && (
              <ul className="mt-4 space-y-1.5">
                {offer.inclusions.slice(0, 3).map((inc, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {inc}
                  </li>
                ))}
                {offer.inclusions.length > 3 && <li className="text-xs text-muted-foreground">+ {offer.inclusions.length - 3} more in the full terms below</li>}
              </ul>
            )}

            {((offer.inclusions.length > 3 || offer.exclusions.length > 0 || offer.terms.length > 0) || offer.blackoutDates.length > 0) && (
              <Collapsible className="mt-4">
                <CollapsibleTrigger className="group flex min-h-11 w-full items-center justify-between rounded-xl bg-secondary px-3.5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-accent">
                  View terms &amp; conditions
                  <ChevronRight className="h-4 w-4 transition-transform group-data-[state=open]:rotate-90" />
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-3 space-y-4 rounded-xl border border-border p-4 text-sm">
                  {offer.inclusions.length > 0 && (
                    <div>
                      <p className="mb-1.5 font-semibold text-success">What's included</p>
                      <ul className="space-y-1">
                        {offer.inclusions.map((t, i) => (
                          <li key={i} className="flex items-start gap-2 text-muted-foreground">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> {t}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {offer.exclusions.length > 0 && (
                    <div>
                      <p className="mb-1.5 font-semibold text-red-600">Not included</p>
                      <ul className="space-y-1">
                        {offer.exclusions.map((t, i) => (
                          <li key={i} className="flex items-start gap-2 text-muted-foreground">
                            <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" /> {t}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {offer.terms.length > 0 && (
                    <div>
                      <p className="mb-1.5 font-semibold text-foreground">Terms of use</p>
                      <ul className="list-decimal space-y-1 pl-4 text-muted-foreground">
                        {offer.terms.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {offer.blackoutDates.length > 0 && (
                    <div>
                      <p className="mb-1.5 font-semibold text-foreground">Blackout dates</p>
                      <p className="text-muted-foreground">{offer.blackoutDates.join(", ")}</p>
                    </div>
                  )}
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>

          {/* ── Offer bill entry (Swiggy Dineout style): the offer's predetermined
                 % applies to the ENTERED bill amount, auto-discount, no coupons ── */}
          <div className="card-soft p-5 sm:p-6">
            <h2 className="navy-heading text-lg font-bold outline-none">Enter your bill amount</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Flat {offer.discountPct}% off is applied automatically on your total bill at {agency.name}.
            </p>

            {/* Large centered amount field (Swiggy Dineout pattern) */}
            <div className={cn(
              "mt-5 flex items-center justify-center gap-1 rounded-2xl border-2 bg-secondary px-4 py-5 transition",
              billAmount && billPaise == null ? "border-red-300" : "border-border focus-within:border-primary"
            )}>
              <span className="text-3xl font-semibold text-muted-foreground">₹</span>
              <input
                type="number"
                inputMode="decimal"
                min={100}
                step={1}
                aria-label="Bill amount in rupees"
                placeholder="0"
                value={billAmount}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
                  setBillAmount(v);
                }}
                className="w-full max-w-[240px] bg-transparent text-center text-4xl font-bold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/40"
              />
            </div>
            {billAmount && billPaise == null && (
              <p role="alert" className="mt-2 text-center text-xs font-medium text-red-600">Enter a bill amount of at least ₹100.</p>
            )}

            {/* Quick amounts */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {[500, 1000, 2000, 5000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setBillAmount(String(v))}
                  className={cn(
                    "pressable min-h-10 rounded-full px-4 text-sm font-semibold transition",
                    Number(billAmount) === v ? "bg-primary text-primary-foreground shadow-sm" : "bg-secondary text-secondary-foreground hover:bg-accent"
                  )}
                >
                  ₹{v.toLocaleString("en-IN")}
                </button>
              ))}
            </div>

            {/* Live savings preview (crystal-glass card) */}
            <div className="glass-card mt-5 rounded-2xl p-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Your bill amount</dt>
                  <dd className="font-semibold text-foreground">{billPaise != null ? formatINR(billPaise) : "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <BadgePercent className="h-3.5 w-3.5 text-success" />
                    Offer discount ({offer.discountPct}%)
                  </dt>
                  <dd className="font-semibold text-success" aria-live="polite">{billPaise != null ? `−${formatINR(billPreview)}` : "—"}</dd>
                </div>
                <Separator className="my-1" />
                <div className="flex items-baseline justify-between">
                  <dt className="font-bold text-foreground">Final amount to pay</dt>
                  <dd className="text-xl font-bold text-success" aria-live="polite">
                    {billPaise != null ? formatINR(billPaise - billPreview) : "—"}
                  </dd>
                </div>
              </dl>
              <p className="mt-2.5 text-[0.6875rem] leading-relaxed text-muted-foreground">
                The discount is applicable on the bill amount — no coupon codes needed. Every booking at {agency.name} gets the same predetermined {offer.discountPct}%.
              </p>
            </div>
          </div>

          <StepActions
            onNext={() => (billPaise != null ? setStep(2) : toast.error("Enter your bill amount to continue."))}
            nextLabel={billPaise != null ? `Continue — you pay ${formatINR(quote?.finalAmount ?? billPaise - billPreview)}` : "Continue"}
            hint="No payment is taken on this step."
          />
        </div>
      )}

      {/* ── Step 2: Your details ─────────────────────────────────────────────── */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="card-soft p-5 sm:p-6">
            <h2 id="checkout-step-heading" tabIndex={-1} className="navy-heading text-lg font-bold outline-none">Booking details</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We share these with {agency.name} so they can welcome you. That's all we use them for.
            </p>
            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ck-name">Full name</Label>
                <Input
                  id="ck-name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => validateField("name")}
                  placeholder="e.g. Priya Sharma"
                  className="h-12 rounded-xl text-base"
                  aria-invalid={!!detailErrors.name}
                  aria-describedby={detailErrors.name ? "ck-name-error" : undefined}
                />
                {detailErrors.name && <p id="ck-name-error" role="alert" className="text-xs text-red-600">{detailErrors.name}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ck-phone">Mobile number</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-muted-foreground">+91</span>
                  <Input
                    id="ck-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={11}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, ""))}
                    onBlur={() => validateField("phone")}
                    placeholder="98765 43210"
                    className="h-12 rounded-xl pl-11 text-base"
                    aria-invalid={!!detailErrors.phone}
                    aria-describedby={detailErrors.phone ? "ck-phone-error" : undefined}
                  />
                </div>
                {detailErrors.phone && <p id="ck-phone-error" role="alert" className="text-xs text-red-600">{detailErrors.phone}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ck-email">Email</Label>
                <Input
                  id="ck-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => validateField("email")}
                  placeholder="you@example.com"
                  className="h-12 rounded-xl text-base"
                  aria-invalid={!!detailErrors.email}
                  aria-describedby={detailErrors.email ? "ck-email-error" : undefined}
                />
                {detailErrors.email && <p id="ck-email-error" role="alert" className="text-xs text-red-600">{detailErrors.email}</p>}
                <p className="text-xs text-muted-foreground">Your voucher and booking confirmation go here.</p>
              </div>
            </div>
          </div>

          {!isWalkin && (
            <div className="rounded-2xl border border-dashed border-border bg-secondary/60 p-4 sm:p-5">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-snug text-foreground">
                <Checkbox
                  checked={remindConsent}
                  onCheckedChange={(v) => setRemindConsent(v === true)}
                  className="mt-0.5"
                  aria-label="Send me a reminder if I don't complete this booking"
                />
                <span>
                  Send me a reminder if I don't complete this booking (optional)
                  <span className="block text-xs text-muted-foreground">One friendly email — no marketing unless you opted in.</span>
                </span>
              </label>
              <Button
                type="button"
                variant="outline"
                onClick={saveAndRemind}
                disabled={reminding}
                className="mt-3 min-h-12 w-full rounded-xl sm:w-auto sm:px-6"
              >
                {reminding ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <PartyPopper className="h-4 w-4" aria-hidden />}
                Save &amp; remind me later
              </Button>
            </div>
          )}

          <StepActions onBack={() => setStep(1)} onNext={() => validateDetails() && setStep(3)} nextLabel="Continue to payment" />
        </div>
      )}

      {/* ── Step 3: Payment method ───────────────────────────────────────────── */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="card-soft p-5 sm:p-6">
            <h2 id="checkout-step-heading" tabIndex={-1} className="navy-heading text-lg font-bold outline-none">How would you like to pay?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose the option that suits you — both lock in the discounted price.</p>
            <div role="radiogroup" aria-label="Payment method" className="mt-4 grid gap-3">
              {onlineAllowed && (
                <button
                  type="button"
                  role="radio"
                  aria-checked={payRoute === "ONLINE"}
                  onClick={() => setPayRoute("ONLINE")}
                  className={cn(
                    "pressable flex items-start gap-3.5 rounded-2xl border p-4 text-left transition",
                    payRoute === "ONLINE" ? "border-transparent bg-accent ring-2 ring-primary" : "border-border bg-white hover:border-primary/40"
                  )}
                >
                  <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full", payRoute === "ONLINE" ? "bg-primary text-primary-foreground" : "bg-accent text-primary")}>
                    <ShieldCheck className="h-5.5 w-5.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">Pay Online</span>
                      <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-bold text-success">Secure online payment</span>
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">Pay the discounted amount now and get an instant voucher.</span>
                  </span>
                  <span className={cn("mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", payRoute === "ONLINE" ? "border-primary bg-primary text-white" : "border-border")}>
                    {payRoute === "ONLINE" && <Check className="h-3 w-3" />}
                  </span>
                </button>
              )}
              {agencyAllowed && (
                <button
                  type="button"
                  role="radio"
                  aria-checked={payRoute === "PAY_AT_AGENCY"}
                  onClick={() => setPayRoute("PAY_AT_AGENCY")}
                  className={cn(
                    "pressable flex items-start gap-3.5 rounded-2xl border p-4 text-left transition",
                    payRoute === "PAY_AT_AGENCY" ? "border-transparent bg-accent ring-2 ring-primary" : "border-border bg-white hover:border-primary/40"
                  )}
                >
                  <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full", payRoute === "PAY_AT_AGENCY" ? "bg-primary text-primary-foreground" : "bg-accent text-primary")}>
                    <Wallet className="h-5.5 w-5.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">Pay to Agency</span>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-muted-foreground">No online payment</span>
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">Reserve now, pay the discounted amount directly at the counter when you visit.</span>
                  </span>
                  <span className={cn("mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", payRoute === "PAY_AT_AGENCY" ? "border-primary bg-primary text-white" : "border-border")}>
                    {payRoute === "PAY_AT_AGENCY" && <Check className="h-3 w-3" />}
                  </span>
                </button>
              )}
            </div>
          </div>

          <StepActions onBack={() => setStep(2)} onNext={() => (payRoute ? setStep(4) : toast.error("Choose a payment method first."))} nextLabel="Review & confirm" />
        </div>
      )}

      {/* ── Step 4: Confirm ──────────────────────────────────────────────────── */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="card-soft p-5 sm:p-6">
            <h2 id="checkout-step-heading" tabIndex={-1} className="navy-heading text-lg font-bold outline-none">Order summary</h2>
            <div className="mt-3 rounded-xl bg-secondary/70 p-3.5">
              <p className="text-sm font-semibold leading-snug text-foreground">{isWalkin ? "Walk-in Bill Discount" : offer.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {agency.name} · {payRoute === "ONLINE" ? "Pay Online" : "Pay to Agency"}
              </p>
              {visitDate && visitTime && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm">
                    <CalendarDays className="h-3.5 w-3.5 text-primary" /> {fmtVisitDay(visitDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm">
                    <Clock className="h-3.5 w-3.5 text-primary" /> {fmtSlot12(visitTime)}
                  </span>
                </div>
              )}
            </div>

            {/* Unified bill-discount summary — both flows: the predetermined %
                (walk-in agency % or offer %) applied to the entered bill amount */}
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Your bill amount</dt>
                <dd className="font-medium">{billPaise != null ? formatINR(billPaise) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">
                  {isWalkin ? "Walk-in discount" : "Offer discount"} ({discountPct}%)
                </dt>
                <dd className="font-semibold text-success">−{billPaise != null ? formatINR(billPaise - (quote?.finalAmount ?? 0)) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Final amount</dt>
                <dd className="font-semibold">{formatINR(quote?.finalAmount ?? 0)}</dd>
              </div>
              {payRoute === "ONLINE" && feePreview.platformFee > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Platform fee</dt>
                  <dd className="font-medium">{formatINR(feePreview.platformFee)}</dd>
                </div>
              )}
              {payRoute === "ONLINE" && feePreview.tax > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{taxLabel} on platform fee</dt>
                  <dd className="font-medium">{formatINR(feePreview.tax)}</dd>
                </div>
              )}
              <Separator className="my-1" />
              <div className="flex items-baseline justify-between">
                <dt className="font-bold text-foreground">{payRoute === "ONLINE" ? "Total payable" : "Payable at agency"}</dt>
                <dd className="text-xl font-bold text-primary" aria-live="polite">
                  {formatINR(payRoute === "ONLINE" ? (quote?.totalCharged ?? 0) : (quote?.finalAmount ?? 0))}
                </dd>
              </div>
              {payRoute === "ONLINE" ? (
                <p className="pt-1 text-xs leading-relaxed text-muted-foreground">
                  Payment secured via MediSave. This is the exact amount the secure payment step will charge — no hidden extras. The discount is applicable on the bill amount.
                </p>
              ) : (
                <p className="pt-1 text-xs leading-relaxed text-muted-foreground">
                  The discount is applicable on the bill amount. Show your voucher at the counter — the final bill is settled there.
                </p>
              )}
            </dl>
            {payRoute !== "ONLINE" && (
              <div className="mt-3 space-y-3 text-sm">
                {feePreview.bookingFee > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Online reservation fee (paid now via MediSave)</span>
                    <span className="font-medium">{formatINR(feePreview.bookingFee)}</span>
                  </div>
                )}
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Wallet className="h-3.5 w-3.5" /> No online payment required
                </p>
                <p className="flex items-center gap-1.5 rounded-xl tone-info px-3.5 py-3 text-xs leading-relaxed" role="note">
                  <Info className="h-3.5 w-3.5 shrink-0" aria-hidden /> {payAtAgencyNote(quote?.finalAmount ?? 0, agency.name)}
                </p>
              </div>
            )}
          </div>

          <div className="card-soft p-5 sm:p-6">
            <h2 className="navy-heading text-lg font-bold">Your details</h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="text-right font-medium">{name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Mobile</dt>
                <dd className="text-right font-medium">+91 {normalisePhone(phone)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="text-right font-medium">{email}</dd>
              </div>
            </dl>
            <button onClick={() => setStep(2)} className="mt-2 min-h-11 text-sm font-semibold text-primary hover:underline">
              Edit details
            </button>
          </div>

          <div className={cn("card-soft p-5 sm:p-6", !agree && "border-amber-200")}>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-snug text-foreground">
              <Checkbox
                checked={agree}
                onCheckedChange={(v) => setAgree(v === true)}
                className="mt-0.5"
                aria-label="Agree to Terms of Use, Refund & Cancellation Policy and Medical Disclaimer"
              />
              <span>I have read and agree to all of the policies below.</span>
            </label>
            {/* Policy links stay OUTSIDE the checkbox label so tapping a link
                never toggles the checkbox (Finding 24) */}
            <p className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1.5 text-sm leading-relaxed">
              <button type="button" onClick={() => navigate("/legal/terms")} className="font-semibold text-primary underline underline-offset-2 hover:text-primary/80">Terms of Use</button>
              <span className="text-muted-foreground">·</span>
              <button type="button" onClick={() => navigate("/legal/refund")} className="font-semibold text-primary underline underline-offset-2 hover:text-primary/80">Refund &amp; Cancellation Policy</button>
              <span className="text-muted-foreground">·</span>
              <button type="button" onClick={() => navigate("/legal/disclaimer")} className="font-semibold text-primary underline underline-offset-2 hover:text-primary/80">Medical Disclaimer</button>
            </p>
            {!agree && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-700">
                <CircleAlert className="h-3.5 w-3.5" /> Please accept the policies to confirm your booking.
              </p>
            )}
          </div>

          <StepActions
            onBack={() => setStep(3)}
            onNext={() => (agree ? confirmBooking() : toast.error("Please accept the policies to continue."))}
            nextLabel={
              payRoute === "ONLINE"
                ? `Confirm & pay ${formatINR(quote?.totalCharged ?? 0)}`
                : "Confirm reservation"
            }
            busy={creating}
          />
        </div>
      )}

      <p className="mt-8 text-center text-xs leading-relaxed text-muted-foreground">
        MediSave does not provide medical advice or emergency services.
      </p>

      {/* ── Sandbox gateway payment sheet ────────────────────────────────────── */}
      <Dialog open={!!paySheet?.open} onOpenChange={(v) => !paying && setPaySheet((s) => (s ? { ...s, open: v } : s))}>
        <DialogContent className="max-w-sm rounded-2xl p-0 sm:max-w-md">
          {paySheet && (
            <>
              <DialogHeader className="brand-gradient rounded-t-2xl px-5 py-4 text-white sm:px-6">
                <DialogTitle className="flex items-center gap-2 text-base">
                  <Lock className="h-4 w-4" /> MediSave Secure Checkout
                </DialogTitle>
                <DialogDescription className="text-white/70">
                  {sandboxMode
                    ? `Sandbox gateway (${paySheet.gateway}) — no real money moves.`
                    : `Secure gateway (${paySheet.gateway})`}
                </DialogDescription>
              </DialogHeader>
              <div className="px-5 py-5 sm:px-6">
                <div className="flex items-end justify-between rounded-xl bg-secondary px-4 py-3.5">
                  <div>
                    <p className="text-xs text-muted-foreground">Amount</p>
                    <p className="text-2xl font-bold text-foreground">{formatINR(paySheet.amount)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Order ID</p>
                    <p className="font-mono text-xs font-semibold text-foreground">{paySheet.orderId}</p>
                  </div>
                </div>

                <p className="mb-2 mt-5 text-sm font-semibold text-foreground">Choose a payment method</p>
                <RadioGroup value={method} onValueChange={(v) => setMethod(v as PayMethod)} className="gap-2">
                  {(
                    [
                      { key: "UPI", label: "UPI", sub: "GPay · PhonePe · Paytm", icon: Smartphone },
                      { key: "CARD", label: "Card", sub: "Credit or debit card", icon: CreditCard },
                      { key: "NETBANKING", label: "Netbanking", sub: "All major banks", icon: Landmark },
                    ] as const
                  ).map((m) => (
                    <Label
                      key={m.key}
                      htmlFor={`pm-${m.key}`}
                      className={cn(
                        "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 transition",
                        method === m.key ? "border-primary bg-accent/50" : "border-border bg-white hover:border-primary/40"
                      )}
                    >
                      <RadioGroupItem id={`pm-${m.key}`} value={m.key} className="h-5 w-5 border-2 data-[state=checked]:border-primary" />
                      <m.icon className={cn("h-5 w-5", method === m.key ? "text-primary" : "text-muted-foreground")} />
                      <span className="flex-1">
                        <span className="block text-sm font-semibold text-foreground">{m.label}</span>
                        <span className="block text-xs text-muted-foreground">{m.sub}</span>
                      </span>
                      {method === m.key && <Check className="h-4 w-4 text-primary" />}
                    </Label>
                  ))}
                </RadioGroup>

                <Button onClick={payNow} disabled={paying} className="pressable mt-5 h-12 w-full rounded-full text-base font-semibold">
                  {paying ? (
                    <>
                      <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden /> Processing payment…
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" /> Pay {formatINR(paySheet.amount)} securely
                    </>
                  )}
                </Button>
                <button
                  onClick={() => {
                    setPaySheet(null);
                    toast.info("Payment pending — you can complete it from your booking page.");
                    navigate(`/booking/${paySheet.reference}`);
                  }}
                  disabled={paying}
                  className="mt-3 min-h-11 w-full text-center text-sm font-medium text-muted-foreground transition hover:text-foreground"
                >
                  Cancel and pay later
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StepActions({
  onBack, onNext, nextLabel, busy, hint,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel: string;
  busy?: boolean;
  hint?: string;
}) {
  return (
    <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10">
      <div className="card-soft flex items-center gap-3 p-3 sm:static sm:rounded-2xl sm:border-border/70 sm:p-0 sm:shadow-none">
        {onBack && (
          <Button variant="outline" onClick={onBack} disabled={busy} className="min-h-12 flex-1 rounded-full sm:flex-none sm:px-6">
            <ChevronLeft className="h-4 w-4" /> Back
          </Button>
        )}
        <Button onClick={onNext} disabled={busy} className="pressable min-h-12 flex-[2] rounded-full text-base font-semibold sm:flex-1">
          {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden /> : null}
          {nextLabel}
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      {hint && <p className="mt-2 text-center text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
