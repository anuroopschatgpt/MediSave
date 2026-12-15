"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { RatingStars, StatusBadge, VerifiedBadge } from "@/components/shared/bits";
import {
  DataTable, DetailRow, MaskedBank, fmtDate, fmtDateTime, useDebounced, useFetch,
  ReasonDialog, ConfirmActionDialog,
} from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Building2, Search, FileText, CircleCheck, CircleX, ThumbsDown, ThumbsUp, Pause, Play,
} from "lucide-react";

// ─── Agencies: approval queue + moderation ───────────────────────────────────

interface AgencyDoc {
  id: string; type: string; fileName: string; status: string; notes: string | null; uploadedAt: string;
}
interface AgencyRow {
  id: string; slug: string; name: string; legalName: string | null; status: string; statusReason: string | null;
  verified: boolean; ratingAvg: number; ratingCount: number; viewCount: number;
  phone: string; email: string; addressLine1: string; landmark: string | null; pincode: string | null;
  gstin: string | null; pan: string | null; regNumber: string | null; bankJson: string | null;
  category: { name: string } | null; city: { name: string } | null; locality: { name: string } | null;
  documents: AgencyDoc[];
  owner: { email: string; name: string } | null;
  _count: { offers: number; bookings: number; reviews: number };
  createdAt: string;
}

const TABS = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "CHANGES_REQUESTED", label: "Changes requested" },
  { key: "REJECTED", label: "Rejected" },
  { key: "SUSPENDED", label: "Suspended" },
] as const;

type ModerateAction = "approve" | "reject" | "suspend" | "request_changes" | "reinstate";

export default function AdminAgencies() {
  const { data, loading, error, reload } = useFetch<{ agencies: AgencyRow[] }>("/api/admin/agencies");
  const [tab, setTab] = React.useState<string>("ALL");
  const [qRaw, setQRaw] = React.useState("");
  const q = useDebounced(qRaw);
  const [detail, setDetail] = React.useState<AgencyRow | null>(null);

  // pending reason dialogs (agency reject / request changes / document reject)
  const [reasonFor, setReasonFor] = React.useState<{ agency: AgencyRow; action: ModerateAction } | null>(null);
  const [docReject, setDocReject] = React.useState<{ doc: AgencyDoc; agency: AgencyRow } | null>(null);
  const [confirmFor, setConfirmFor] = React.useState<{ agency: AgencyRow; action: ModerateAction } | null>(null);

  const agencies = data?.agencies ?? [];
  const counts = React.useMemo(() => {
    const c: Record<string, number> = { ALL: agencies.length };
    for (const a of agencies) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [agencies]);

  const filtered = agencies.filter((a) => {
    if (tab !== "ALL" && a.status !== tab) return false;
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (
      a.name.toLowerCase().includes(s) ||
      a.email.toLowerCase().includes(s) ||
      a.slug.toLowerCase().includes(s) ||
      (a.owner?.email ?? "").toLowerCase().includes(s)
    );
  });

  const moderate = React.useCallback(async (id: string, action: ModerateAction, reason?: string) => {
    await api.post("/api/admin/moderate", { entityType: "AGENCY", id, action, reason });
    const msgs: Record<string, string> = {
      approve: "Agency approved — they can now list offers.",
      reject: "Application rejected. The agency has been notified.",
      suspend: "Agency suspended — offers are hidden from the marketplace.",
      request_changes: "Changes requested — the agency has been notified.",
      reinstate: "Agency reinstated — listings are live again.",
    };
    toast.success(msgs[action] ?? "Done.");
    reload();
    setDetail((d) => (d && d.id === id ? null : d));
  }, [reload]);

  const current = detail ? agencies.find((a) => a.id === detail.id) ?? detail : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-lg sm:text-xl">Agencies</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Review applications, verify documents and manage partner accounts.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={qRaw} onChange={(e) => setQRaw(e.target.value)} placeholder="Search name, email…" className="min-h-11 pl-9" aria-label="Search agencies" />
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
        getRowKey={(a) => a.id}
        onRowClick={(a) => setDetail(a)}
        empty={
          tab === "PENDING"
            ? { icon: CircleCheck, title: "No agencies awaiting review", body: "The approval queue is clear. New applications will appear here." }
            : { icon: Building2, title: "No agencies found", body: q ? "Try a different search." : "Agencies will appear here once they apply." }
        }
        cols={[
          {
            header: "Agency",
            cell: (a) => (
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <span className="truncate">{a.name}</span> <VerifiedBadge verified={a.verified} />
                </p>
                <p className="text-xs text-muted-foreground">{a.category?.name ?? "—"} · {a.city?.name ?? "—"}</p>
              </div>
            ),
          },
          { header: "Owner", cell: (a) => <span className="text-sm text-muted-foreground">{a.owner?.email ?? "—"}</span> },
          { header: "Listings", cell: (a) => <span className="text-sm">{a._count.offers} offers · {a._count.bookings} bookings</span> },
          { header: "Rating", cell: (a) => <RatingStars value={a.ratingAvg} count={a.ratingCount} /> },
          { header: "Status", cell: (a) => <StatusBadge status={a.status} /> },
          { header: "Applied", className: "text-right", cell: (a) => <span className="text-xs text-muted-foreground">{fmtDate(a.createdAt)}</span> },
        ]}
        mobile={(a) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                {a.name} <VerifiedBadge verified={a.verified} />
              </p>
              <StatusBadge status={a.status} />
            </div>
            <p className="text-xs text-muted-foreground">{a.category?.name ?? "—"} · {a.city?.name ?? "—"} · {a.owner?.email ?? "no owner"}</p>
            <p className="text-xs text-muted-foreground">{a._count.offers} offers · {a._count.bookings} bookings · applied {fmtDate(a.createdAt)}</p>
          </div>
        )}
      />

      {/* Detail dialog */}
      <Dialog open={!!detail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {current && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  {current.name} <VerifiedBadge verified={current.verified} /> <StatusBadge status={current.status} />
                </DialogTitle>
                <DialogDescription>
                  {current.category?.name ?? "—"} · {current.city?.name ?? "—"}{current.locality?.name ? ` · ${current.locality.name}` : ""} · Applied {fmtDate(current.createdAt)}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-x-6 sm:grid-cols-2">
                <div>
                  <DetailRow label="Legal name">{current.legalName ?? "—"}</DetailRow>
                  <DetailRow label="Contact">{current.phone}</DetailRow>
                  <DetailRow label="Email">{current.email}</DetailRow>
                  <DetailRow label="Address">
                    {[current.addressLine1, current.landmark, current.pincode].filter(Boolean).join(", ") || "—"}
                  </DetailRow>
                </div>
                <div>
                  <DetailRow label="Owner">{current.owner ? `${current.owner.name} (${current.owner.email})` : "—"}</DetailRow>
                  <DetailRow label="GSTIN / PAN">{[current.gstin, current.pan].filter(Boolean).join(" · ") || "—"}</DetailRow>
                  <DetailRow label="Reg. number">{current.regNumber ?? "—"}</DetailRow>
                  <DetailRow label="Stats">{current._count.offers} offers · {current._count.bookings} bookings · {current.viewCount} views</DetailRow>
                </div>
              </div>

              {current.statusReason && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <span className="font-semibold">Last moderation note: </span>{current.statusReason}
                </p>
              )}

              {/* Bank details (masked) */}
              <div>
                <h4 className="mb-2 text-sm font-semibold text-foreground">Payout bank details</h4>
                <MaskedBank bankJson={current.bankJson} />
              </div>

              <Separator />

              {/* Documents */}
              <div>
                <h4 className="mb-2 text-sm font-semibold text-foreground">Verification documents ({current.documents.length})</h4>
                {current.documents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {current.documents.map((d) => (
                      <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 p-3">
                        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{d.type.replaceAll("_", " ")} · {d.fileName}</p>
                          <p className="text-xs text-muted-foreground">Uploaded {fmtDateTime(d.uploadedAt)}{d.notes ? ` · ${d.notes}` : ""}</p>
                        </div>
                        <StatusBadge status={d.status} />
                        {d.status === "PENDING" && (
                          <span className="flex gap-1.5">
                            <Button
                              size="sm" variant="outline" className="min-h-11 border-green-200 text-green-700 hover:bg-green-50"
                              onClick={async () => {
                                try {
                                  await api.post("/api/admin/moderate", { entityType: "DOCUMENT", id: d.id, action: "approve" });
                                  toast.success("Document approved.");
                                  reload();
                                } catch (e) { toast.error((e as Error).message); }
                              }}
                            >
                              <CircleCheck className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              size="sm" variant="outline" className="min-h-11 border-red-200 text-red-600 hover:bg-red-50"
                              onClick={() => setDocReject({ doc: d, agency: current })}
                            >
                              <CircleX className="h-3.5 w-3.5" /> Reject
                            </Button>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Separator />

              {/* Moderation actions */}
              <div>
                <h4 className="mb-2 text-sm font-semibold text-foreground">Moderation</h4>
                <div className="flex flex-wrap gap-2">
                  {current.status !== "APPROVED" && (
                    <Button className="min-h-11" onClick={() => setConfirmFor({ agency: current, action: "approve" })}>
                      <ThumbsUp className="h-4 w-4" /> Approve
                    </Button>
                  )}
                  {(current.status === "PENDING" || current.status === "CHANGES_REQUESTED" || current.status === "REJECTED") && (
                    <>
                      <Button variant="outline" className="min-h-11" onClick={() => setReasonFor({ agency: current, action: "request_changes" })}>
                        Request changes
                      </Button>
                      <Button variant="outline" className="min-h-11 border-red-200 text-red-600 hover:bg-red-50" onClick={() => setReasonFor({ agency: current, action: "reject" })}>
                        <ThumbsDown className="h-4 w-4" /> Reject
                      </Button>
                    </>
                  )}
                  {current.status === "APPROVED" && (
                    <Button variant="outline" className="min-h-11 border-red-200 text-red-600 hover:bg-red-50" onClick={() => setConfirmFor({ agency: current, action: "suspend" })}>
                      <Pause className="h-4 w-4" /> Suspend
                    </Button>
                  )}
                  {current.status === "SUSPENDED" && (
                    <Button variant="outline" className="min-h-11" onClick={() => setConfirmFor({ agency: current, action: "reinstate" })}>
                      <Play className="h-4 w-4" /> Reinstate
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reason-required moderation (agency reject / request changes / document reject) */}
      {(() => {
        const ctx = reasonFor
          ? {
              key: "agency",
              title: reasonFor.action === "reject" ? `Reject ${reasonFor.agency.name}` : `Request changes from ${reasonFor.agency.name}`,
              description: "The agency sees this note in their partner portal and by email.",
              confirmLabel: reasonFor.action === "reject" ? "Reject application" : "Send request",
              destructive: reasonFor.action === "reject",
              close: () => setReasonFor(null),
              run: async (reason: string) => {
                try {
                  await moderate(reasonFor.agency.id, reasonFor.action, reason);
                } catch (e) {
                  return (e as Error).message;
                }
              },
            }
          : docReject
            ? {
                key: "doc",
                title: `Reject “${docReject.doc.fileName}”`,
                description: `Document verification for ${docReject.agency.name}. The agency is asked to re-upload.`,
                confirmLabel: "Reject document",
                destructive: true,
                close: () => setDocReject(null),
                run: async (reason: string) => {
                  try {
                    await api.post("/api/admin/moderate", { entityType: "DOCUMENT", id: docReject.doc.id, action: "reject", reason });
                    toast.success("Document rejected — the agency can re-upload.");
                    reload();
                  } catch (e) {
                    return (e as Error).message;
                  }
                },
              }
            : null;
        if (!ctx) return null;
        return (
          <ReasonDialog
            key={ctx.key}
            open
            onOpenChange={(v) => !v && ctx.close()}
            title={ctx.title}
            description={ctx.description}
            confirmLabel={ctx.confirmLabel}
            destructive={ctx.destructive}
            onSubmit={ctx.run}
          />
        );
      })()}

      {/* Simple confirmations */}
      <ConfirmActionDialog
        open={!!confirmFor}
        onOpenChange={(v) => !v && setConfirmFor(null)}
        title={
          confirmFor?.action === "approve" ? `Approve ${confirmFor?.agency.name}?`
          : confirmFor?.action === "suspend" ? `Suspend ${confirmFor?.agency.name}?`
          : `Reinstate ${confirmFor?.agency.name}?`
        }
        body={
          confirmFor?.action === "approve" ? "The agency becomes live on the marketplace and can list offers immediately."
          : confirmFor?.action === "suspend" ? "All their offers will be hidden from the marketplace until reinstated."
          : "The agency's listings will become visible on the marketplace again."
        }
        confirmLabel={confirmFor?.action === "approve" ? "Approve agency" : confirmFor?.action === "suspend" ? "Suspend" : "Reinstate"}
        destructive={confirmFor?.action === "suspend"}
        onConfirm={async () => {
          if (!confirmFor) return;
          await moderate(confirmFor.agency.id, confirmFor.action);
        }}
      />
    </div>
  );
}
