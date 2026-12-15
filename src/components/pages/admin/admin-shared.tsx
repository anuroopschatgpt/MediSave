"use client";

import * as React from "react";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/shared/bits";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Landmark } from "lucide-react";
import { toast } from "sonner";

// ─── Shared hooks & atoms for the admin portal sections ─────────────────────

export function useFetch<T>(path: string | null) {
  const [data, setData] = React.useState<T | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    if (!path) return;
    let alive = true;
    setLoading(true);
    setError(null);
    api
      .get<T>(path)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (!alive) return;
        setError(e.message);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [path, tick]);

  const reload = React.useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload };
}

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// ─── Date formatting ─────────────────────────────────────────────────────────

const dtf = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", opts);

export function fmtDate(iso?: string | Date | null): string {
  if (!iso) return "—";
  return dtf({ day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

export function fmtDateTime(iso?: string | Date | null): string {
  if (!iso) return "—";
  return dtf({ day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso));
}

export function relTime(iso?: string | Date | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(iso);
}

// ─── KPI card ────────────────────────────────────────────────────────────────

export function KpiCard({
  label, value, sub, icon: Icon, tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "default" | "teal" | "amber" | "red" | "green";
}) {
  const tones: Record<string, string> = {
    default: "bg-muted text-muted-foreground",
    teal: "bg-accent text-accent-foreground",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-600",
    green: "bg-success-soft text-success",
  };
  return (
    <div className="card-soft p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        {Icon && (
          <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", tones[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className="navy-heading mt-1.5 text-xl font-bold sm:text-2xl">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

// ─── Responsive data table (desktop table → mobile stacked cards) ───────────

export interface Col<T> {
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  className?: string;
}

export function DataTable<T>({
  rows, cols, mobile, loading, error, onRetry, empty, getRowKey, onRowClick,
}: {
  rows: T[];
  cols: Array<Col<T>>;
  mobile: (row: T) => React.ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  empty?: { icon?: React.ComponentType<{ className?: string }>; title: string; body?: string };
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
}) {
  if (error) return <ErrorState body={error} onRetry={onRetry} />;
  if (loading) {
    return (
      <div className="space-y-3">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }
  if (!rows.length && empty) return <EmptyState icon={empty.icon} title={empty.title} body={empty.body} />;
  if (!rows.length) return <EmptyState title="Nothing here yet" />;

  return (
    <>
      {/* Desktop table */}
      <div className="card-soft hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                {cols.map((c, i) => (
                  <TableHead key={i} className={cn("whitespace-nowrap text-xs font-semibold text-muted-foreground", c.className)}>
                    {c.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={getRowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(onRowClick && "cursor-pointer")}
                >
                  {cols.map((c, i) => (
                    <TableCell key={i} className={cn("align-middle", c.className)}>
                      {c.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
      {/* Mobile stacked cards */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div
            key={getRowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={cn("card-soft p-4", onRowClick && "cursor-pointer active:bg-secondary/60")}
          >
            {mobile(row)}
          </div>
        ))}
      </div>
    </>
  );
}

// ─── Misc helpers ────────────────────────────────────────────────────────────

export function parseJsonSafe<T = Record<string, unknown>>(raw?: string | null): T | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return (v && typeof v === "object" ? v : null) as T | null;
  } catch {
    return null;
  }
}

/** Pretty meta chips for audit rows / automation payloads */
export function MetaChips({ meta, max = 8 }: { meta: Record<string, unknown> | null; max?: number }) {
  if (!meta) return null;
  const entries = Object.entries(meta).slice(0, max);
  if (!entries.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {entries.map(([k, v]) => (
        <span key={k} className="inline-flex max-w-full items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/70">{k}:</span>
          <span className="truncate">{typeof v === "number" && k.toLowerCase().includes("amount") ? formatINR(v) : String(v)}</span>
        </span>
      ))}
    </div>
  );
}

/** Masked bank details — only show bank name + last 4 of account number */
export function MaskedBank({ bankJson }: { bankJson?: string | null }) {
  const bank = parseJsonSafe<{ accountName?: string; accountNumber?: string; ifsc?: string; bankName?: string }>(bankJson);
  if (!bank || (!bank.bankName && !bank.accountNumber)) {
    return <p className="text-sm text-muted-foreground">No bank details on file.</p>;
  }
  const acc = bank.accountNumber ?? "";
  const last4 = acc.slice(-4);
  return (
    <div className="flex items-start gap-2 rounded-xl bg-secondary p-3">
      <Landmark className="mt-0.5 h-4 w-4 text-muted-foreground" />
      <div className="text-sm">
        <p className="font-medium text-foreground">{bank.bankName ?? "Bank account"}</p>
        <p className="text-xs text-muted-foreground">
          A/C ••••{last4 || "••••"} · {bank.ifsc ?? "IFSC on file"}
          {bank.accountName ? ` · ${bank.accountName}` : ""}
        </p>
        <p className="mt-1 text-xs text-muted-foreground/80">Full account details are masked in the admin console for security.</p>
      </div>
    </div>
  );
}

/** Field label + value row for detail dialogs */
export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-right text-sm text-foreground">{children}</span>
    </div>
  );
}

export function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const el = document.createElement("textarea");
  el.value = text;
  document.body.appendChild(el);
  el.select();
  document.execCommand("copy");
  document.body.removeChild(el);
  return Promise.resolve();
}

/** Stat chip used in snapshot rows */
export function StatChip({ label, count, className }: { label: string; count: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-2.5 py-1 text-xs", className)}>
      <span className="font-bold text-foreground">{count}</span>
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}

// ─── Reason-required action dialog (reject / request changes / hold notes) ───

export function ReasonDialog({
  open, onOpenChange, title, description, label, placeholder, confirmLabel = "Confirm",
  destructive, onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  label?: string;
  placeholder?: string;
  confirmLabel?: string;
  destructive?: boolean;
  onSubmit: (reason: string) => Promise<string | void>; // return an error string to keep open
}) {
  const [value, setValue] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) setValue("");
  }, [open]);

  const submit = async () => {
    if (!value.trim()) {
      toast.error(label ? `${label} is required.` : "Please enter a reason.");
      return;
    }
    setBusy(true);
    try {
      const err = await onSubmit(value.trim());
      if (typeof err === "string") {
        toast.error(err);
      } else {
        onOpenChange(false);
      }
    } catch (e) {
      toast.error((e as Error).message || "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground" htmlFor="reason-dialog-field">
            {label ?? "Reason"} <span className="text-red-600">*</span>
          </label>
          <Textarea
            id="reason-dialog-field"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder ?? "Explain briefly — this is shared with the recipient."}
            rows={4}
            className="min-h-11"
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy} className={destructive ? "bg-red-600 text-white hover:bg-red-700" : ""}>
            {busy ? "Working…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Small destructive-confirm wrapper: runs an async action after confirmation */
export function ConfirmActionDialog({
  open, onOpenChange, title, body, confirmLabel = "Confirm", destructive, onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  body: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = React.useState(false);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={destructive ? "bg-red-600 text-white hover:bg-red-700" : ""}
            onClick={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onConfirm();
                onOpenChange(false);
              } catch (err) {
                toast.error((err as Error).message || "Action failed.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Working…" : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
