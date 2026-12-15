"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { DataTable, MetaChips, fmtDateTime, parseJsonSafe, useDebounced, useFetch } from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Search, ScrollText, ShieldCheck, UserCircle2, Cog } from "lucide-react";

// ─── Audit log: who did what, across the platform ────────────────────────────

interface AuditRow {
  id: string; actorId: string | null; actorRole: string | null; actorName: string | null;
  action: string; entityType: string | null; entityId: string | null;
  metaJson: string | null; createdAt: string;
}

const ROLE_STYLES: Record<string, string> = {
  ADMIN: "bg-accent text-accent-foreground",
  AGENCY: "bg-secondary text-secondary-foreground",
  CUSTOMER: "bg-muted text-muted-foreground",
  SYSTEM: "bg-amber-50 text-amber-700",
};

const ACTION_TONES: Array<[RegExp, string]> = [
  [/REJECT|SUSPEND|CANCEL|REFUND_ISSUED|HOLD|FAIL/i, "bg-red-50 text-red-600"],
  [/APPROVE|ACTIVATE|PAID|REINSTATE|RELEASE|COMPLETE|SENT|CREATED/i, "bg-success-soft text-success"],
  [/PAUSE|HOLD|REQUEST_CHANGES|SKIPPED|PENDING/i, "bg-amber-50 text-amber-700"],
];

function actionTone(action: string): string {
  for (const [re, cls] of ACTION_TONES) if (re.test(action)) return cls;
  return "bg-muted text-muted-foreground";
}

export default function AdminAudit() {
  const [qRaw, setQRaw] = React.useState("");
  const q = useDebounced(qRaw, 400);
  const path = React.useMemo(() => `/api/admin/audit${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`, [q]);
  const { data, loading, error, reload } = useFetch<{ logs: AuditRow[] }>(path);

  const rows = data?.logs ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-lg sm:text-xl">Audit log</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Every moderation, refund, payout and settings change — full accountability.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={qRaw} onChange={(e) => setQRaw(e.target.value)} placeholder="Search action, actor…" className="min-h-11 pl-9" aria-label="Search audit log" />
        </div>
      </div>

      <DataTable
        rows={rows}
        loading={loading}
        error={error}
        onRetry={reload}
        getRowKey={(l) => l.id}
        empty={{ icon: ScrollText, title: "No audit entries", body: q ? "Nothing matches that search." : "Actions will be recorded here as the team works." }}
        cols={[
          {
            header: "Action",
            cell: (l) => (
              <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold tracking-wide", actionTone(l.action))}>
                {l.action.replaceAll("_", " ")}
              </span>
            ),
          },
          {
            header: "Actor",
            cell: (l) => (
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{l.actorName ?? "System"}</p>
                {l.actorRole && (
                  <span className={cn("mt-0.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold", ROLE_STYLES[l.actorRole] ?? "bg-muted text-muted-foreground")}>
                    {l.actorRole === "SYSTEM" ? <Cog className="h-2.5 w-2.5" /> : l.actorRole === "ADMIN" ? <ShieldCheck className="h-2.5 w-2.5" /> : <UserCircle2 className="h-2.5 w-2.5" />}
                    {l.actorRole}
                  </span>
                )}
              </div>
            ),
          },
          {
            header: "Entity",
            cell: (l) => (
              <div className="min-w-0">
                <p className="text-sm text-foreground">{l.entityType ?? "—"}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">{l.entityId ?? ""}</p>
              </div>
            ),
          },
          {
            header: "Details",
            cell: (l) => <MetaChips meta={parseJsonSafe(l.metaJson)} max={4} />,
            className: "max-w-72",
          },
          { header: "When", className: "text-right", cell: (l) => <span className="whitespace-nowrap text-xs text-muted-foreground">{fmtDateTime(l.createdAt)}</span> },
        ]}
        mobile={(l) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold tracking-wide", actionTone(l.action))}>
                {l.action.replaceAll("_", " ")}
              </span>
              <span className="whitespace-nowrap text-xs text-muted-foreground">{fmtDateTime(l.createdAt)}</span>
            </div>
            <p className="text-sm">
              <span className="font-medium text-foreground">{l.actorName ?? "System"}</span>
              {l.actorRole && <span className="ml-1.5 text-xs text-muted-foreground">({l.actorRole})</span>}
            </p>
            <p className="text-xs text-muted-foreground">{l.entityType ?? "—"} <span className="font-mono">{l.entityId ?? ""}</span></p>
            <MetaChips meta={parseJsonSafe(l.metaJson)} max={4} />
          </div>
        )}
      />
    </div>
  );
}
