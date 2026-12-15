"use client";

import * as React from "react";
import { BadgeCheck, ScanLine, Search } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/client/api";
import { formatINR } from "@/lib/money";
import { PayLabels, StatusBadge } from "@/components/shared/bits";
import { Input } from "@/components/ui/input";
import { LoadingCard, RedeemConfirmDialog, fmtDate } from "./partner-ui";

// ─── Validate voucher: dedicated counter tool with all result states ─────────

interface ValidateResult {
  state: "VALID" | "REDEEMED" | "CANCELLED" | "EXPIRED" | "PENDING_PAYMENT";
  message: string;
  booking: {
    id: string; reference: string; status: string; payRoute: string; paymentStatus: string;
    customerName: string; customerPhone: string; offerTitle: string;
    finalAmount: number; totalCharged: number;
  };
  voucher: { code: string; status: string; expiresAt: string };
  canRedeem: boolean;
}

type LookupState =
  | { kind: "result"; result: ValidateResult }
  | { kind: "not-found"; message: string }
  | { kind: "foreign"; message: string }
  | { kind: "error"; message: string };

const STATE_META: Record<string, { title: string; wrap: string; chip: string }> = {
  VALID: { title: "Valid voucher", wrap: "border-green-200 bg-green-50/60", chip: "bg-success text-white" },
  REDEEMED: { title: "Already redeemed", wrap: "border-amber-200 bg-amber-50/70", chip: "bg-amber-500 text-white" },
  PENDING_PAYMENT: { title: "Payment pending", wrap: "border-amber-200 bg-amber-50/70", chip: "bg-amber-500 text-white" },
  EXPIRED: { title: "Expired voucher", wrap: "border-gray-200 bg-gray-50", chip: "bg-gray-500 text-white" },
  CANCELLED: { title: "Cancelled booking", wrap: "border-red-200 bg-red-50/70", chip: "bg-red-600 text-white" },
};

export default function ValidateSection() {
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [redeemBusy, setRedeemBusy] = React.useState(false);
  const [lookup, setLookup] = React.useState<LookupState | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const validate = async (raw?: string) => {
    const value = (raw ?? code).replace(/\s+/g, "").toUpperCase();
    if (!value) {
      toast.error("Enter a voucher code or booking reference.");
      return;
    }
    setCode(value);
    setBusy(true);
    setLookup(null);
    try {
      const result = await api.post<ValidateResult>("/api/partner/vouchers/validate", { code: value });
      setLookup({ kind: "result", result });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setLookup({ kind: "not-found", message: e.message });
      } else if (e instanceof ApiError && e.status === 403) {
        setLookup({ kind: "foreign", message: e.message });
      } else {
        setLookup({ kind: "error", message: e instanceof Error ? e.message : "Lookup failed. Please try again." });
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmedResult = lookup?.kind === "result" ? lookup.result : null;

  const confirmRedeem = async () => {
    const r = confirmedResult;
    if (!r) return;
    setConfirmOpen(false);
    setRedeemBusy(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>(`/api/partner/bookings/${r.booking.id}/action`, {
        action: "REDEEM", method: "CODE",
      });
      toast.success(res.message || "Voucher marked redeemed.");
      await validate(r.voucher.code); // refresh the card to its new state
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Redemption failed.");
      await validate(r.voucher.code);
    } finally {
      setRedeemBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="navy-heading text-xl sm:text-2xl">Validate a voucher</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Counter tool — enter the customer's voucher code (MS-XXXX-XXXX) or booking reference (MSB-…).
        </p>
      </div>

      <section aria-label="Voucher lookup" className="card-soft p-5 sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            validate();
          }}
          className="flex flex-col gap-3 sm:flex-row"
          role="search"
        >
          <div className="relative flex-1">
            <ScanLine className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" aria-hidden />
            <Input
              ref={inputRef}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="MS-XXXX-XXXX or MSB-…"
              aria-label="Voucher code or booking reference"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="h-14 rounded-2xl pl-12 text-lg font-semibold tracking-wide"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-primary px-7 text-base font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
          >
            <Search className="h-5 w-5" aria-hidden />
            {busy ? "Checking…" : "Check voucher"}
          </button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">Press Enter to check. Spaces are ignored — pasted codes are cleaned automatically.</p>
      </section>

      {busy && <LoadingCard />}

      {!busy && lookup?.kind === "result" && <ResultCard
        result={lookup.result}
        redeemBusy={redeemBusy}
        onRedeem={() => setConfirmOpen(true)}
      />}

      {!busy && lookup?.kind === "not-found" && (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 px-5 py-6 text-center" role="status">
          <p className="text-base font-semibold text-gray-600">No voucher found</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{lookup.message}</p>
        </div>
      )}

      {!busy && lookup?.kind === "foreign" && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-6 text-center" role="alert">
          <p className="text-base font-semibold text-red-700">Different agency's voucher</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-red-600/90">{lookup.message}</p>
        </div>
      )}

      {!busy && lookup?.kind === "error" && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-6 text-center" role="alert">
          <p className="text-sm text-red-700">{lookup.message}</p>
        </div>
      )}

      <RedeemConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        voucherCode={confirmedResult?.voucher.code ?? ""}
        customerName={confirmedResult?.booking.customerName ?? ""}
        offerTitle={confirmedResult?.booking.offerTitle ?? ""}
        amountPaise={confirmedResult?.booking.payRoute === "PAY_AT_AGENCY" ? confirmedResult?.booking.finalAmount : undefined}
        amountLabel="Collect from customer"
        busy={redeemBusy}
        onConfirm={confirmRedeem}
      />
    </div>
  );
}

function ResultCard({
  result, redeemBusy, onRedeem,
}: {
  result: ValidateResult;
  redeemBusy: boolean;
  onRedeem: () => void;
}) {
  const meta = STATE_META[result.state] ?? STATE_META.VALID;
  const payAtAgency = result.booking.payRoute === "PAY_AT_AGENCY";

  return (
    <section aria-label="Voucher result" className={cn("rounded-2xl border p-5 sm:p-6", meta.wrap)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide", meta.chip)}>
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
            {meta.title}
          </span>
          <StatusBadge status={result.booking.status} />
        </div>
        <p className="font-mono text-sm font-bold tracking-wider text-foreground">{result.voucher.code}</p>
      </div>

      <p className={cn(
        "mt-3 rounded-xl px-3.5 py-2.5 text-sm font-medium",
        result.state === "VALID" ? "bg-white/70 text-green-800" :
        result.state === "REDEEMED" || result.state === "PENDING_PAYMENT" ? "bg-white/70 text-amber-800" :
        result.state === "CANCELLED" ? "bg-white/70 text-red-700" : "bg-white/70 text-gray-600"
      )}>
        {result.message}
      </p>

      <div className="mt-4 grid gap-3 rounded-2xl bg-white/80 p-4 sm:grid-cols-2">
        <Detail label="Customer" value={result.booking.customerName} />
        <Detail label="Phone" value={result.booking.customerPhone} />
        <Detail label="Offer" value={result.booking.offerTitle} className="sm:col-span-2" />
        <Detail label="Booking reference" value={result.booking.reference} mono />
        <Detail label="Voucher valid until" value={fmtDate(result.voucher.expiresAt)} />
        {payAtAgency ? (
          <Detail label="Collect from customer" value={formatINR(result.booking.finalAmount)} strong />
        ) : (
          <Detail label="Already paid via MediSave" value={formatINR(result.booking.totalCharged)} strong />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PayLabels payRoute={result.booking.payRoute} />
          <span className="text-xs text-muted-foreground">Payment: {result.booking.paymentStatus.replaceAll("_", " ").toLowerCase()}</span>
        </div>
        {result.canRedeem && (
          <button
            onClick={onRedeem}
            disabled={redeemBusy}
            className="inline-flex h-11 items-center rounded-full bg-success px-6 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {redeemBusy ? "Marking…" : "Mark as redeemed"}
          </button>
        )}
      </div>
    </section>
  );
}

function Detail({ label, value, mono, strong, className }: { label: string; value: string; mono?: boolean; strong?: boolean; className?: string }) {
  return (
    <div className={className}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-sm text-foreground", mono && "font-mono font-semibold tracking-wide", strong && "text-base font-bold")}>{value}</p>
    </div>
  );
}
