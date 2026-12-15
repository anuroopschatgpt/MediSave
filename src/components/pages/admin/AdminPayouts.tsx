"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { StatusBadge } from "@/components/shared/bits";
import { DataTable, fmtDate, useFetch, ReasonDialog, ConfirmActionDialog } from "./admin-shared";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Wallet, FileStack, ArrowRight } from "lucide-react";

// ─── Payouts: settlement ledger + payout lifecycle ───────────────────────────

interface PayoutRow {
  id: string; reference: string;
  grossAmount: number; commissionAmount: number; tdsAmount: number; netAmount: number;
  status: string; periodStart: string; periodEnd: string; scheduledDate: string;
  paidAt: string | null; paymentRef: string | null; notes: string | null;
  bookingCount: number;
  agency: { name: string; slug: string };
}

interface PayoutData {
  payouts: PayoutRow[];
  agencies: Array<{ id: string; name: string }>;
  eligible: Record<string, Array<{ reference: string; settlementAmount: number; status: string }>>;
}

export default function AdminPayouts() {
  const { data, loading, error, reload } = useFetch<PayoutData>("/api/admin/payouts");
  const [agencyId, setAgencyId] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  // payout lifecycle dialogs
  const [payFor, setPayFor] = React.useState<PayoutRow | null>(null);
  const [payRef, setPayRef] = React.useState("");
  const [holdFor, setHoldFor] = React.useState<PayoutRow | null>(null);
  const [processFor, setProcessFor] = React.useState<PayoutRow | null>(null);

  const agencies = data?.agencies ?? [];
  const ledger = agencyId ? data?.eligible[agencyId] ?? [] : [];
  const ledgerTotal = ledger.reduce((s, b) => s + b.settlementAmount, 0);

  const createPayout = async () => {
    if (!agencyId) {
      toast.error("Select an agency first.");
      return;
    }
    setCreating(true);
    try {
      const r = await api.post<{ payout: PayoutRow }>("/api/admin/payouts", { agencyId });
      toast.success(`Payout ${r.payout.reference} created — ${formatINR(r.payout.netAmount)} scheduled.`);
      setAgencyId("");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const patchPayout = async (id: string, action: "process" | "pay" | "hold" | "release", extra?: { paymentRef?: string; notes?: string }) => {
    await api.patch(`/api/admin/payouts/${id}`, { action, ...extra });
    const msgs: Record<string, string> = {
      process: "Payout moved to processing.",
      pay: "Payout marked as paid — the agency has been notified",
      hold: "Payout put on hold.",
      release: "Payout released back to scheduled.",
    };
    toast.success(msgs[action]);
    reload();
  };

  const renderActions = (p: PayoutRow) => (
    <div className="flex flex-wrap justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      {p.status === "PENDING" && (
        <Button size="sm" variant="outline" className="min-h-11" onClick={() => setProcessFor(p)}>Process</Button>
      )}
      {(p.status === "PROCESSING" || p.status === "PENDING") && (
        <Button size="sm" className="min-h-11" onClick={() => { setPayFor(p); setPayRef(""); }}>Mark paid</Button>
      )}
      {(p.status === "PENDING" || p.status === "PROCESSING") && (
        <Button size="sm" variant="outline" className="min-h-11 border-amber-200 text-amber-700 hover:bg-amber-50" onClick={() => setHoldFor(p)}>Hold</Button>
      )}
      {p.status === "ON_HOLD" && (
        <Button size="sm" variant="outline" className="min-h-11" onClick={async () => {
          try { await patchPayout(p.id, "release"); } catch (e) { toast.error((e as Error).message); }
        }}>Release</Button>
      )}
      {p.status === "PAID" && <span className="text-xs text-muted-foreground">Settled {fmtDate(p.paidAt)}</span>}
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="navy-heading text-lg sm:text-xl">Payouts</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Settle redeemed online bookings to agencies and track the payout lifecycle.</p>
      </div>

      {/* Create payout flow */}
      <div className="card-soft p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><FileStack className="h-4 w-4 text-primary" /> Create payout</h3>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="payout-agency">Agency</Label>
            <Select value={agencyId} onValueChange={setAgencyId}>
              <SelectTrigger id="payout-agency" className="min-h-11 w-full">
                <SelectValue placeholder="Select an agency…" />
              </SelectTrigger>
              <SelectContent>
                {agencies.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}{(data?.eligible[a.id]?.length ?? 0) > 0 ? ` · ${data!.eligible[a.id].length} settled` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Only redeemed / completed online bookings that are not yet part of a payout are eligible.
            </p>
          </div>
          <div className="rounded-xl bg-secondary p-3">
            {!agencyId ? (
              <p className="text-sm text-muted-foreground">Select an agency to preview its eligible settlement ledger.</p>
            ) : ledger.length === 0 ? (
              <p className="text-sm text-muted-foreground">No settled bookings pending for this agency — nothing to pay out yet.</p>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Eligible ledger ({ledger.length})</p>
                <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto pr-1 text-sm [scrollbar-width:thin]">
                  {ledger.map((b) => (
                    <li key={b.reference} className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{b.reference}</span>
                      <span className="flex items-center gap-2">
                        <StatusBadge status={b.status} />
                        <span className="font-medium">{formatINR(b.settlementAmount)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-center justify-between border-t border-border/70 pt-2">
                  <span className="text-sm font-semibold">Total payout</span>
                  <span className="flex items-center gap-1.5 font-bold text-primary">{formatINR(ledgerTotal)} <ArrowRight className="h-3.5 w-3.5" /></span>
                </div>
                <Button onClick={createPayout} disabled={creating} className="mt-3 min-h-11 w-full sm:w-auto">
                  {creating ? "Creating…" : `Create payout · ${formatINR(ledgerTotal)}`}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Payouts list */}
      <DataTable
        rows={data?.payouts ?? []}
        loading={loading}
        error={error}
        onRetry={reload}
        getRowKey={(p) => p.id}
        empty={{
          icon: Wallet,
          title: "No payouts yet",
          body: "Create a payout above once agencies accumulate settled bookings.",
        }}
        cols={[
          {
            header: "Payout",
            cell: (p) => (
              <div>
                <p className="font-mono text-xs font-semibold text-foreground">{p.reference}</p>
                <p className="text-xs text-muted-foreground">{p.agency.name}</p>
              </div>
            ),
          },
          {
            header: "Period",
            cell: (p) => (
              <span className="whitespace-nowrap text-xs text-muted-foreground">
                {fmtDate(p.periodStart)} – {fmtDate(p.periodEnd)} · {p.bookingCount} bookings
              </span>
            ),
          },
          { header: "Gross", cell: (p) => <span className="whitespace-nowrap text-sm">{formatINR(p.grossAmount)}</span> },
          { header: "Commission", cell: (p) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatINR(p.commissionAmount)}</span> },
          { header: "Net", cell: (p) => <span className="whitespace-nowrap text-sm font-semibold text-foreground">{formatINR(p.netAmount)}</span> },
          { header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
          {
            header: "Schedule",
            cell: (p) => (
              <span className="whitespace-nowrap text-xs text-muted-foreground">
                {p.status === "PAID" ? `Paid ${fmtDate(p.paidAt)}` : `Due ${fmtDate(p.scheduledDate)}`}
              </span>
            ),
          },
          { header: "Actions", className: "text-right", cell: renderActions },
        ]}
        mobile={(p) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-xs font-semibold text-foreground">{p.reference}</p>
                <p className="text-sm font-medium text-foreground">{p.agency.name}</p>
              </div>
              <StatusBadge status={p.status} />
            </div>
            <p className="text-xs text-muted-foreground">{fmtDate(p.periodStart)} – {fmtDate(p.periodEnd)} · {p.bookingCount} bookings</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span>Gross <b>{formatINR(p.grossAmount)}</b></span>
              <span className="text-muted-foreground">Commission {formatINR(p.commissionAmount)}</span>
              <span className={cn("font-bold text-primary")}>Net {formatINR(p.netAmount)}</span>
            </div>
            <p className="text-xs text-muted-foreground">{p.status === "PAID" ? `Paid ${fmtDate(p.paidAt)}` : `Scheduled ${fmtDate(p.scheduledDate)}`}{p.notes ? ` · ${p.notes}` : ""}</p>
            {renderActions(p)}
          </div>
        )}
      />

      {/* Mark paid dialog */}
      <Dialog open={!!payFor} onOpenChange={(v) => !v && setPayFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mark payout paid — {payFor?.reference}</DialogTitle>
            <DialogDescription>
              {payFor ? `${formatINR(payFor.netAmount)} to ${payFor.agency.name}. The agency is notified instantly.` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="payment-ref">Bank / UTR reference (optional)</Label>
            <Input id="payment-ref" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. UTIB00001234567890" className="min-h-11" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayFor(null)}>Cancel</Button>
            <Button
              onClick={async () => {
                if (!payFor) return;
                try {
                  await patchPayout(payFor.id, "pay", { paymentRef: payRef.trim() || undefined });
                  setPayFor(null);
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              Mark as paid
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hold with notes */}
      <ReasonDialog
        open={!!holdFor}
        onOpenChange={(v) => !v && setHoldFor(null)}
        title={`Hold payout ${holdFor?.reference ?? ""}`}
        description="The agency sees the hold reason in their partner portal."
        label="Hold notes"
        confirmLabel="Put on hold"
        destructive
        onSubmit={async (notes) => {
          if (!holdFor) return;
          try {
            await patchPayout(holdFor.id, "hold", { notes });
          } catch (e) {
            return (e as Error).message;
          }
        }}
      />

      {/* Process confirm */}
      <ConfirmActionDialog
        open={!!processFor}
        onOpenChange={(v) => !v && setProcessFor(null)}
        title={`Start processing ${processFor?.reference}?`}
        body="The payout moves to processing while the transfer is initiated to the agency's bank account."
        confirmLabel="Process payout"
        onConfirm={async () => {
          if (!processFor) return;
          await patchPayout(processFor.id, "process");
        }}
      />
    </div>
  );
}
