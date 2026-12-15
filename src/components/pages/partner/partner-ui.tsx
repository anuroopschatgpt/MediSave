"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { CardSkeleton } from "@/components/shared/bits";
import {
  AlertDialog as AlertDialogRoot,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";

// ─── Shared helpers for the Partner Portal sections ──────────────────────────

/** Fetch helper with loading / error / retry — mirrors portal API conventions. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = React.useState<T | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(0);
  const fnRef = React.useRef(fn);
  React.useEffect(() => {
    fnRef.current = fn;
  });
  const key = JSON.stringify(deps);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fnRef
      .current()
      .then((d) => {
        if (alive) {
          setData(d);
          setLoading(false);
        }
      })
      .catch((e: unknown) => {
        if (alive) {
          setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [key, tick]);

  const reload = React.useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload };
}

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

export function LoadingCard() {
  return <CardSkeleton />;
}

export interface MetricCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  hint?: string;
}

export function MetricCard({ icon: Icon, label, value, hint }: MetricCardProps) {
  return (
    <div className="card-soft p-4">
      <div className="flex items-start gap-1.5 text-muted-foreground">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {/* Two-line label instead of truncate — KPI names stay readable (Finding 38) */}
        <span className="text-xs font-medium leading-snug">{label}</span>
      </div>
      <p className="mt-2 truncate text-lg font-bold text-foreground sm:text-xl" title={typeof value === "string" ? value : undefined}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground" title={hint}>{hint}</p>}
    </div>
  );
}

type BannerTone = "info" | "amber" | "red" | "green";

const TONE_STYLES: Record<BannerTone, { wrap: string; icon: React.ComponentType<{ className?: string }>; iconColor: string }> = {
  info: { wrap: "border-blue-100 bg-blue-50/70", icon: Info, iconColor: "text-blue-600" },
  amber: { wrap: "border-amber-200 bg-amber-50/80", icon: AlertTriangle, iconColor: "text-amber-600" },
  red: { wrap: "border-red-200 bg-red-50/80", icon: XCircle, iconColor: "text-red-600" },
  green: { wrap: "border-green-200 bg-green-50/80", icon: CheckCircle2, iconColor: "text-green-700" },
};

export function StatusBanner({
  tone,
  title,
  body,
  action,
  className,
}: {
  tone: BannerTone;
  title: string;
  body?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const t = TONE_STYLES[tone];
  const Icon = t.icon;
  return (
    <div className={cn("flex flex-col gap-3 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between", t.wrap, className)} role="status">
      <div className="flex items-start gap-3">
        <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", t.iconColor)} aria-hidden />
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          {body && <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{body}</p>}
        </div>
      </div>
      {action && <div className="shrink-0 sm:pl-8">{action}</div>}
    </div>
  );
}

/** Friendly gate shown when the agency is not APPROVED yet. */
export function GateCard({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card-soft flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-50">
        <Info className="h-6 w-6 text-amber-600" aria-hidden />
      </span>
      <p className="font-semibold text-foreground">{title}</p>
      <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{body}</p>
      {action}
    </div>
  );
}

// ─── Date formatting ──────────────────────────────────────────────────────────

export function fmtDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function fmtDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function daysUntil(value: string | Date): number {
  return Math.ceil((new Date(value).getTime() - Date.now()) / 86400000);
}

// ─── Dynamic string list editor (inclusions / exclusions / terms) ─────────────

export function StringListField({
  label,
  hint,
  placeholder,
  items,
  onChange,
  required,
  inputLabel,
}: {
  label: string;
  hint?: string;
  placeholder?: string;
  items: string[];
  onChange: (items: string[]) => void;
  required?: boolean;
  inputLabel?: string;
}) {
  const [draft, setDraft] = React.useState("");

  const add = () => {
    const v = draft.trim();
    if (!v) return;
    if (!items.includes(v)) onChange([...items, v]);
    setDraft("");
  };

  return (
    <div>
      <label className="text-sm font-medium text-foreground">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      {items.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {items.map((item, i) => (
            <li key={`${i}-${item}`} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/60 px-3 py-2">
              <span className="min-w-0 truncate text-sm text-foreground">{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, idx) => idx !== i))}
                className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                aria-label={`Remove ${item}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder ?? "Add an item"}
          aria-label={inputLabel ?? label}
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="button"
          onClick={add}
          className="h-10 shrink-0 rounded-xl bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition hover:bg-accent"
        >
          Add
        </button>
      </div>
    </div>
  );
}

// ─── Shared types for portal payloads ─────────────────────────────────────────

export interface PartnerVoucherBrief {
  code: string;
  status: string;
  expiresAt: string;
}

export interface RedeemConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  voucherCode: string;
  customerName: string;
  offerTitle: string;
  amountPaise?: number;
  amountLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
}

/**
 * Confirmation dialog used by both the Bookings list and the Validate tool —
 * requires an explicit identity-check acknowledgement before redeeming.
 */
export function RedeemConfirmDialog({
  open, onOpenChange, voucherCode, customerName, offerTitle, amountPaise, amountLabel, busy, onConfirm,
}: RedeemConfirmProps) {
  const [checked, setChecked] = React.useState(false);
  React.useEffect(() => {
    if (open) setChecked(false);
  }, [open]);

  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Redeem this voucher?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm">
              <div className="rounded-xl bg-secondary p-3 text-left">
                <p className="font-mono text-base font-bold tracking-wider text-foreground">{voucherCode}</p>
                <p className="mt-1 text-foreground/80">Customer: {customerName}</p>
                <p className="text-foreground/80">Offer: {offerTitle}</p>
                {amountPaise !== undefined && (
                  <p className="text-foreground/80">
                    {amountLabel ?? "Amount"}: <span className="font-semibold">{formatINR(amountPaise)}</span>
                  </p>
                )}
              </div>
              <p className="text-red-600">Redeeming marks the voucher as used — this cannot be undone.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/50 p-3">
          <Checkbox checked={checked} onCheckedChange={(v) => setChecked(v === true)} className="mt-0.5" />
          <span className="text-sm leading-snug text-foreground">I verified the customer's identity and voucher details.</span>
        </label>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={!checked || busy}
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            className="bg-success text-white hover:bg-success/90"
          >
            {busy ? "Redeeming…" : "Mark redeemed"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialogRoot>
  );
}


