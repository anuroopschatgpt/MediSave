"use client";

import * as React from "react";
import {
  Stethoscope, Microscope, Hospital, Smile, Eye, Pill, Activity, Home, HeartPulse,
  ShieldCheck, Star, MapPin, BadgeCheck, Clock, Wallet, Lock, FileText, Landmark, UserRound,
} from "lucide-react";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

// ─── Small shared UI atoms used across all pages ─────────────────────────────

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  stethoscope: Stethoscope, microscope: Microscope, hospital: Hospital, smile: Smile,
  eye: Eye, pill: Pill, activity: Activity, home: Home, userRound: UserRound, heartPulse: HeartPulse,
};

export function CategoryIcon({ icon, className }: { icon: string; className?: string }) {
  const Cmp = ICONS[icon] ?? HeartPulse;
  return <Cmp className={cn("h-5 w-5", className)} />;
}

export function Money({ paise, className, strike }: { paise: number; className?: string; strike?: boolean }) {
  return <span className={cn(strike && "line-through opacity-60", className)}>{formatINR(paise)}</span>;
}

export function RatingStars({ value, count, size = "sm" }: { value: number; count?: number; size?: "sm" | "md" }) {
  const star = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Rated ${value} out of 5`}>
      <span className="inline-flex items-center gap-0.5 rounded-md bg-rating-soft px-1.5 py-0.5">
        <Star className={cn(star, "fill-current text-rating")} />
        <span className={cn("font-semibold text-rating", size === "sm" ? "text-xs" : "text-sm")}>{value > 0 ? value.toFixed(1) : "New"}</span>
      </span>
      {typeof count === "number" && count > 0 && <span className="text-xs text-muted-foreground">({count})</span>}
    </span>
  );
}

export function VerifiedBadge({ verified }: { verified: boolean }) {
  if (!verified) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
      <BadgeCheck className="h-3.5 w-3.5" /> Verified
    </span>
  );
}

export function DiscountBadge({ pct, className }: { pct: number; className?: string }) {
  if (pct <= 0) return null;
  return (
    <span className={cn("inline-flex items-center rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground", className)}>
      {pct}% OFF
    </span>
  );
}

export function PayLabels({ payRoute, className }: { payRoute: string; className?: string }) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
      {(payRoute === "ONLINE" || payRoute === "BOTH") && (
        <span className="inline-flex items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-xs font-medium text-accent-foreground">
          <Lock className="h-3 w-3" /> Pay online
        </span>
      )}
      {(payRoute === "PAY_AT_AGENCY" || payRoute === "BOTH") && (
        <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground">
          <Wallet className="h-3 w-3" /> Pay at agency
        </span>
      )}
    </span>
  );
}

// Status → semantic tone token (see globals.css). Adding a status = adding a
// row here; the colours themselves live in the design tokens, not inline.
const STATUS_STYLES: Record<string, string> = {
  CONFIRMED: "bg-accent text-accent-foreground",
  RESERVED: "tone-info",
  REDEEMED: "tone-success",
  COMPLETED: "tone-success",
  PENDING_PAYMENT: "tone-warning",
  PENDING: "tone-warning",
  PENDING_REVIEW: "tone-warning",
  CANCELLED: "tone-danger",
  REJECTED: "tone-danger",
  EXPIRED: "tone-neutral",
  NO_SHOW: "tone-neutral",
  ACTIVE: "tone-success",
  PAUSED: "tone-warning",
  DRAFT: "tone-neutral",
  APPROVED: "tone-success",
  SUSPENDED: "tone-danger",
  CHANGES_REQUESTED: "tone-warning",
  PAID_ONLINE: "tone-success",
  PAY_AT_AGENCY: "tone-info",
  REFUND_INITIATED: "tone-warning",
  REFUNDED: "tone-success",
  OPEN: "tone-warning",
  IN_PROGRESS: "tone-info",
  RESOLVED: "tone-success",
  CLOSED: "tone-neutral",
  PROCESSING: "tone-info",
  ON_HOLD: "tone-warning",
  PAID: "tone-success",
};

const STATUS_LABELS: Record<string, string> = {
  CONFIRMED: "Confirmed", RESERVED: "Reserved", REDEEMED: "Redeemed", COMPLETED: "Completed",
  PENDING_PAYMENT: "Payment pending", PENDING: "Pending", PENDING_REVIEW: "Pending review",
  CANCELLED: "Cancelled", REJECTED: "Rejected", EXPIRED: "Expired", NO_SHOW: "No-show",
  ACTIVE: "Active", PAUSED: "Paused", DRAFT: "Draft", APPROVED: "Approved", SUSPENDED: "Suspended",
  CHANGES_REQUESTED: "Changes requested", PAID_ONLINE: "Paid online", PAY_AT_AGENCY: "Pay at agency",
  REFUND_INITIATED: "Refund initiated", REFUNDED: "Refunded", OPEN: "Open", IN_PROGRESS: "In progress",
  RESOLVED: "Resolved", CLOSED: "Closed", PROCESSING: "Processing", ON_HOLD: "On hold", PAID: "Paid",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", STATUS_STYLES[status] ?? "tone-neutral", className)}>
      {STATUS_LABELS[status] ?? status.replaceAll("_", " ")}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon?: React.ComponentType<{ className?: string }>; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-secondary/50 px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-background shadow-sm">
        {Icon ? <Icon className="h-7 w-7 text-muted-foreground" /> : <FileText className="h-7 w-7 text-muted-foreground" />}
      </div>
      <div>
        <p className="font-semibold text-foreground">{title}</p>
        {body && <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", body, onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-100 bg-red-50/50 px-6 py-12 text-center">
      <p className="font-semibold text-red-700">{title}</p>
      {body && <p className="max-w-sm text-sm text-red-600/80">{body}</p>}
      {onRetry && (
        <button onClick={onRetry} className="pressable mt-1 rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50">
          Try again
        </button>
      )}
    </div>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("card-soft animate-pulse p-5", className)}>
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-xl bg-muted" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/2 rounded bg-muted" />
          <div className="h-3 w-1/3 rounded bg-muted" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-muted" />
        <div className="h-3 w-2/3 rounded bg-muted" />
      </div>
    </div>
  );
}

export function SectionHeading({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="navy-heading text-xl sm:text-2xl">{title}</h2>
        {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function AddressLine({ addressLine1, landmark, city, locality, pincode, className }: { addressLine1?: string; landmark?: string | null; city?: string; locality?: string; pincode?: string | null; className?: string }) {
  const parts = [addressLine1, landmark, locality, city, pincode].filter(Boolean);
  return (
    <span className={cn("inline-flex items-start gap-1 text-sm text-muted-foreground", className)}>
      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{parts.join(", ")}</span>
    </span>
  );
}

export function HoursPill({ open }: { open?: boolean }) {
  if (open === undefined) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", open ? "tone-success" : "tone-neutral")}>
      <Clock className="h-3 w-3" /> {open ? "Open now" : "Closed"}
    </span>
  );
}

export function TrustItem({ icon, title, body }: { icon: string; title: string; body: string }) {
  const icons: Record<string, React.ComponentType<{ className?: string }>> = {
    "shield-check": ShieldCheck, "file-text": FileText, lock: Lock, wallet: Wallet, landmark: Landmark,
  };
  const Icon = icons[icon] ?? ShieldCheck;
  return (
    <div className="card-soft flex items-start gap-3 p-4 sm:p-5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}
