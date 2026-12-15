"use client";

import * as React from "react";
import { useApp } from "@/lib/client/store";
import { navigate } from "@/lib/client/router";
import { useFetch } from "./admin-shared";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Building2, Tag, CalendarCheck, Users, Wallet, TicketPercent,
  FileText, Network, LifeBuoy, ScrollText, Zap, Settings, ShieldCheck,
} from "lucide-react";

import AdminOverview from "./AdminOverview";
import AdminAgencies from "./AdminAgencies";
import AdminOffers from "./AdminOffers";
import AdminBookings from "./AdminBookings";
import AdminCustomers from "./AdminCustomers";
import AdminPayouts from "./AdminPayouts";
import AdminCoupons from "./AdminCoupons";
import AdminContent from "./AdminContent";
import AdminTaxonomy from "./AdminTaxonomy";
import AdminTickets from "./AdminTickets";
import AdminAudit from "./AdminAudit";
import AdminAutomations from "./AdminAutomations";
import AdminSettings from "./AdminSettings";

// ─── Admin portal shell: sticky sidebar (desktop) / chip nav (mobile) ────────

export const ADMIN_SECTIONS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "agencies", label: "Agencies", icon: Building2 },
  { key: "offers", label: "Offers", icon: Tag },
  { key: "bookings", label: "Bookings", icon: CalendarCheck },
  { key: "customers", label: "Customers", icon: Users },
  { key: "payouts", label: "Payouts", icon: Wallet },
  { key: "coupons", label: "Coupons", icon: TicketPercent },
  { key: "content", label: "CMS content", icon: FileText },
  { key: "taxonomy", label: "Taxonomy", icon: Network },
  { key: "tickets", label: "Tickets", icon: LifeBuoy },
  { key: "audit", label: "Audit log", icon: ScrollText },
  { key: "automations", label: "Automations", icon: Zap },
  { key: "settings", label: "Settings", icon: Settings },
] as const;

export type AdminSectionKey = (typeof ADMIN_SECTIONS)[number]["key"];

function AdminNavButtons({
  section, openTickets, layout,
}: {
  section: string;
  openTickets: number;
  layout: "sidebar" | "chips";
}) {
  return (
    <>
      {ADMIN_SECTIONS.map(({ key, label, icon: Icon }) => {
        const active = section === key;
        if (layout === "sidebar") {
          return (
            <button
              key={key}
              onClick={() => navigate(`/admin/${key}`)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">{label}</span>
              {key === "tickets" && openTickets > 0 && (
                <span className={cn(
                  "grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-bold",
                  active ? "bg-primary-foreground text-primary" : "bg-red-100 text-red-600"
                )}>
                  {openTickets}
                </span>
              )}
            </button>
          );
        }
        return (
          <button
            key={key}
            onClick={() => navigate(`/admin/${key}`)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors",
              active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
            {key === "tickets" && openTickets > 0 && (
              <span className={cn(
                "grid h-4.5 min-w-4.5 place-items-center rounded-full px-1 text-xs font-bold",
                active ? "bg-primary-foreground text-primary" : "bg-red-100 text-red-600"
              )}>
                {openTickets}
              </span>
            )}
          </button>
        );
      })}
    </>
  );
}

export default function AdminPortal({ section }: { section?: string }) {
  const { user } = useApp();
  const active = ADMIN_SECTIONS.some((s) => s.key === section) ? section! : "overview";

  // Open support tickets badge — light poll, refetch when returning to tickets tab
  const ticketsQ = useFetch<{ tickets: unknown[] }>(`/api/admin/tickets?status=OPEN`);
  const openTickets = ticketsQ.data?.tickets.length ?? 0;
  React.useEffect(() => {
    const t = setInterval(ticketsQ.reload, 60_000);
    return () => clearInterval(t);
  }, [ticketsQ.reload]);
  React.useEffect(() => {
    if (section === "tickets") ticketsQ.reload();
  }, [section]);

  return (
    <div className="section-gray min-h-full">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {/* Page header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <ShieldCheck className="h-5.5 w-5.5" />
            </span>
            <div>
              <h1 className="navy-heading text-xl sm:text-2xl">Admin portal</h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Signed in as <span className="font-medium text-foreground">{user?.name ?? "Admin"}</span> · Platform admin
              </p>
            </div>
          </div>
        </header>

        <div className="flex items-start gap-6">
          {/* Desktop sticky sidebar */}
          <nav aria-label="Admin sections" className="sticky top-24 hidden w-56 shrink-0 flex-col gap-1 rounded-2xl border border-border/70 bg-card p-2 lg:flex">
            <AdminNavButtons section={active} openTickets={openTickets} layout="sidebar" />
          </nav>

          {/* Content column */}
          <div className="min-w-0 flex-1">
            {/* Mobile chip nav */}
            <div className="mb-5 -mx-4 overflow-x-auto px-4 pb-1 lg:hidden" role="navigation" aria-label="Admin sections">
              <div className="flex w-max gap-2">
                <AdminNavButtons section={active} openTickets={openTickets} layout="chips" />
              </div>
            </div>

            <section aria-label={`Admin ${active}`}>
              {active === "overview" && <AdminOverview />}
              {active === "agencies" && <AdminAgencies />}
              {active === "offers" && <AdminOffers />}
              {active === "bookings" && <AdminBookings />}
              {active === "customers" && <AdminCustomers />}
              {active === "payouts" && <AdminPayouts />}
              {active === "coupons" && <AdminCoupons />}
              {active === "content" && <AdminContent />}
              {active === "taxonomy" && <AdminTaxonomy />}
              {active === "tickets" && <AdminTickets />}
              {active === "audit" && <AdminAudit />}
              {active === "automations" && <AdminAutomations />}
              {active === "settings" && <AdminSettings />}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
