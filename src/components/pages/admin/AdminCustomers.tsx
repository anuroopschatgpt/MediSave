"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/shared/bits";
import { DataTable, fmtDate, useDebounced, useFetch } from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Search, Users, Mail, MessageCircle, ShieldCheck, ShieldOff } from "lucide-react";

// ─── Customers: read-only management view ────────────────────────────────────

interface CustomerRow {
  id: string; name: string; email: string; phone: string; status: string;
  emailConsent: boolean; whatsappConsent: boolean;
  bookings: number; reviews: number; createdAt: string;
}

export default function AdminCustomers() {
  const { data, loading, error, reload } = useFetch<{ customers: CustomerRow[] }>("/api/admin/customers");
  const [qRaw, setQRaw] = React.useState("");
  const q = useDebounced(qRaw);

  const customers = (data?.customers ?? []).filter((c) => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return c.name.toLowerCase().includes(s) || c.email.toLowerCase().includes(s) || (c.phone ?? "").includes(s);
  });

  const consentIcons = (c: CustomerRow) => (
    <span className="inline-flex items-center gap-1.5" aria-label={`Email consent ${c.emailConsent ? "granted" : "not granted"}, WhatsApp consent ${c.whatsappConsent ? "granted" : "not granted"}`}>
      <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs", c.emailConsent ? "bg-success-soft text-success" : "bg-muted text-muted-foreground")}>
        <Mail className="h-3 w-3" /> {c.emailConsent ? "Email" : "No email"}
      </span>
      <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs", c.whatsappConsent ? "bg-success-soft text-success" : "bg-muted text-muted-foreground")}>
        <MessageCircle className="h-3 w-3" /> {c.whatsappConsent ? "WhatsApp" : "No WA"}
      </span>
    </span>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-lg sm:text-xl">Customers</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Read-only view of customer accounts, consents and activity.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={qRaw} onChange={(e) => setQRaw(e.target.value)} placeholder="Search name, email, phone…" className="min-h-11 pl-9" aria-label="Search customers" />
        </div>
      </div>

      <DataTable
        rows={customers}
        loading={loading}
        error={error}
        onRetry={reload}
        getRowKey={(c) => c.id}
        empty={{ icon: Users, title: "No customers found", body: q ? "Try a different search." : "Customer accounts will appear here as people sign up." }}
        cols={[
          {
            header: "Customer",
            cell: (c) => (
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{c.name}</p>
                <p className="truncate text-xs text-muted-foreground">{c.email}</p>
              </div>
            ),
          },
          { header: "Phone", cell: (c) => <span className="text-sm text-muted-foreground">{c.phone || "—"}</span> },
          { header: "Consents", cell: consentIcons },
          { header: "Bookings", cell: (c) => <span className="text-sm font-semibold">{c.bookings}</span> },
          { header: "Reviews", cell: (c) => <span className="text-sm">{c.reviews}</span> },
          {
            header: "Status",
            cell: (c) => (
              <span className="inline-flex items-center gap-1 text-xs">
                {c.status === "ACTIVE" ? <ShieldCheck className="h-3.5 w-3.5 text-success" /> : <ShieldOff className="h-3.5 w-3.5 text-red-500" />}
                {c.status === "ACTIVE" ? "Active" : c.status.replaceAll("_", " ")}
              </span>
            ),
          },
          { header: "Joined", className: "text-right", cell: (c) => <span className="text-xs text-muted-foreground">{fmtDate(c.createdAt)}</span> },
        ]}
        mobile={(c) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{c.name}</p>
                <p className="truncate text-xs text-muted-foreground">{c.email}</p>
              </div>
              {c.status === "ACTIVE" ? <ShieldCheck className="h-4 w-4 shrink-0 text-success" /> : <ShieldOff className="h-4 w-4 shrink-0 text-red-500" />}
            </div>
            <p className="text-xs text-muted-foreground">{c.phone || "No phone"}</p>
            {consentIcons(c)}
            <p className="text-xs text-muted-foreground">{c.bookings} bookings · {c.reviews} reviews · joined {fmtDate(c.createdAt)}</p>
          </div>
        )}
      />
    </div>
  );
}
