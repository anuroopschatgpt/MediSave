"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { Money, PayLabels, StatusBadge, VerifiedBadge } from "@/components/shared/bits";
import { DataTable, useDebounced, useFetch, ReasonDialog, ConfirmActionDialog } from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip";
import { Search, Tag, Info, CircleCheck } from "lucide-react";

// ─── Offers: moderation queue for agency-submitted offers ────────────────────

interface OfferRow {
  id: string; title: string; description: string;
  originalPrice: number; discountedPrice: number; discountPct: number;
  payRoute: string; dailyCap: number; combinable: boolean; expiresAt: string;
  status: string; statusReason: string | null; createdAt: string;
  agency: { id: string; name: string; slug: string; status: string; verified: boolean };
  category: { name: string } | null;
  _count: { bookings: number };
}

const TABS = [
  { key: "PENDING_REVIEW", label: "Pending review" },
  { key: "ACTIVE", label: "Active" },
  { key: "PAUSED", label: "Paused" },
  { key: "REJECTED", label: "Rejected" },
  { key: "ALL", label: "All" },
] as const;

export default function AdminOffers() {
  const { data, loading, error, reload } = useFetch<{ offers: OfferRow[] }>("/api/admin/offers");
  const [tab, setTab] = React.useState<string>("PENDING_REVIEW");
  const [qRaw, setQRaw] = React.useState("");
  const q = useDebounced(qRaw);

  const [rejectFor, setRejectFor] = React.useState<OfferRow | null>(null);
  const [pauseFor, setPauseFor] = React.useState<OfferRow | null>(null);
  const [activateFor, setActivateFor] = React.useState<OfferRow | null>(null);

  const offers = data?.offers ?? [];
  const counts = React.useMemo(() => {
    const c: Record<string, number> = { ALL: offers.length };
    for (const o of offers) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [offers]);

  const filtered = offers.filter((o) => {
    if (tab !== "ALL" && o.status !== tab) return false;
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return o.title.toLowerCase().includes(s) || o.agency.name.toLowerCase().includes(s);
  });

  const isExpired = (o: OfferRow) => new Date(o.expiresAt).getTime() < Date.now();
  const canActivate = (o: OfferRow) => (o.status === "PENDING_REVIEW" || o.status === "PAUSED" || o.status === "REJECTED") && !isExpired(o);

  const act = async (o: OfferRow, action: "activate" | "reject" | "pause", reason?: string) => {
    await api.post("/api/admin/moderate", { entityType: "OFFER", id: o.id, action, reason });
    const msgs = {
      activate: `“${o.title}” is live on the marketplace.`,
      reject: `“${o.title}” rejected — the agency has been notified.`,
      pause: `“${o.title}” paused and hidden from search.`,
    };
    toast.success(msgs[action]);
    reload();
  };

  const renderActions = (o: OfferRow) => (
    <div className="flex flex-wrap justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      {canActivate(o) && (
        <Button size="sm" variant="outline" className="min-h-11 border-green-200 text-green-700 hover:bg-green-50" onClick={() => setActivateFor(o)}>
          <CircleCheck className="h-3.5 w-3.5" /> Activate
        </Button>
      )}
      {o.status === "ACTIVE" && (
        <Button size="sm" variant="outline" className="min-h-11" onClick={() => setPauseFor(o)}>
          Pause
        </Button>
      )}
      {(o.status === "PENDING_REVIEW" || o.status === "ACTIVE") && (
        <Button size="sm" variant="outline" className="min-h-11 border-red-200 text-red-600 hover:bg-red-50" onClick={() => setRejectFor(o)}>
          Reject
        </Button>
      )}
      {!canActivate(o) && o.status !== "ACTIVE" && <span className="text-xs text-muted-foreground">{isExpired(o) ? "Expired" : "—"}</span>}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-lg sm:text-xl">Offers</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Moderate agency offers before they go live, and manage the catalogue.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={qRaw} onChange={(e) => setQRaw(e.target.value)} placeholder="Search offers…" className="min-h-11 pl-9" aria-label="Search offers" />
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          {TABS.map((t) => (
            <TabsTrigger
              key={t.key}
              value={t.key}
              className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {t.label}
              <span className={cn("ml-1.5 rounded-full px-1.5 text-xs font-bold", tab === t.key ? "bg-primary-foreground/20" : "bg-secondary")}>
                {counts[t.key] ?? 0}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        rows={filtered}
        loading={loading}
        error={error}
        onRetry={reload}
        getRowKey={(o) => o.id}
        empty={
          tab === "PENDING_REVIEW"
            ? { icon: CircleCheck, title: "No offers awaiting review", body: "The moderation queue is clear." }
            : { icon: Tag, title: "No offers found", body: q ? "Try a different search." : "Offers submitted by agencies will appear here." }
        }
        cols={[
          {
            header: "Offer",
            cell: (o) => (
              <div className="min-w-0 max-w-64">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <span className="truncate">{o.title}</span>
                  {isExpired(o) && (
                    <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-500">Expired</span>
                  )}
                </p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  {o.agency.name} <VerifiedBadge verified={o.agency.verified} />
                </p>
              </div>
            ),
          },
          {
            header: "Price",
            cell: (o) => (
              <div className="whitespace-nowrap text-sm">
                <Money paise={o.originalPrice} strike className="mr-1.5 text-xs" />
                <span className="font-semibold text-foreground">{formatINR(o.discountedPrice)}</span>
                <span className="ml-1 text-xs font-medium text-primary">{o.discountPct}% off</span>
              </div>
            ),
          },
          { header: "Pay route", cell: (o) => <PayLabels payRoute={o.payRoute} /> },
          {
            header: "Status",
            cell: (o) => (
              <TooltipProvider delayDuration={0}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex cursor-help items-center gap-1">
                      <StatusBadge status={o.status} />
                      {o.statusReason && <Info className="h-3.5 w-3.5 text-muted-foreground" />}
                    </span>
                  </TooltipTrigger>
                  {o.statusReason && (
                    <TooltipContent className="max-w-64 text-xs"><p>{o.statusReason}</p></TooltipContent>
                  )}
                </Tooltip>
              </TooltipProvider>
            ),
          },
          { header: "Bookings", cell: (o) => <span className="text-sm">{o._count.bookings}</span> },
          {
            header: "Expires",
            cell: (o) => <span className={cn("whitespace-nowrap text-xs", isExpired(o) ? "text-muted-foreground" : "text-foreground")}>{new Date(o.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>,
          },
          { header: "Actions", className: "text-right", cell: renderActions },
        ]}
        mobile={(o) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium leading-snug text-foreground">
                {o.title} {isExpired(o) && <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-500">Expired</span>}
              </p>
              <StatusBadge status={o.status} />
            </div>
            <p className="text-xs text-muted-foreground">{o.agency.name} · {o.category?.name ?? "—"}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm">
                <Money paise={o.originalPrice} strike className="mr-1.5 text-xs" />
                <span className="font-semibold">{formatINR(o.discountedPrice)}</span>
                <span className="ml-1 text-xs font-medium text-primary">{o.discountPct}% off</span>
              </span>
              <PayLabels payRoute={o.payRoute} />
            </div>
            <p className="text-xs text-muted-foreground">{o._count.bookings} bookings · expires {fmtShort(o.expiresAt)}</p>
            {renderActions(o)}
          </div>
        )}
      />

      <ReasonDialog
        open={!!rejectFor}
        onOpenChange={(v) => !v && setRejectFor(null)}
        title={`Reject “${rejectFor?.title}”`}
        description="Explain what needs fixing — the agency sees this in their partner portal."
        confirmLabel="Reject offer"
        destructive
        onSubmit={async (reason) => {
          if (!rejectFor) return;
          try {
            await act(rejectFor, "reject", reason);
          } catch (e) {
            return (e as Error).message;
          }
        }}
      />

      <ConfirmActionDialog
        open={!!activateFor}
        onOpenChange={(v) => !v && setActivateFor(null)}
        title={`Activate “${activateFor?.title}”?`}
        body="The offer becomes publicly visible and bookable right away."
        confirmLabel="Activate offer"
        onConfirm={async () => {
          if (!activateFor) return;
          await act(activateFor, "activate");
        }}
      />

      <ConfirmActionDialog
        open={!!pauseFor}
        onOpenChange={(v) => !v && setPauseFor(null)}
        title={`Pause “${pauseFor?.title}”?`}
        body="The offer is hidden from search and can no longer be booked until re-activated."
        confirmLabel="Pause offer"
        destructive
        onConfirm={async () => {
          if (!pauseFor) return;
          await act(pauseFor, "pause");
        }}
      />
    </div>
  );
}

function fmtShort(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
