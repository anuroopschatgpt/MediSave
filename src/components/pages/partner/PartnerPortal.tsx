"use client";

import * as React from "react";
import {
  LayoutDashboard, Tags, CalendarCheck, ScanLine, Wallet, Star, Building2, CircleHelp,
  BadgeCheck, ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/client/api";
import { navigate } from "@/lib/client/router";
import { useApp } from "@/lib/client/store";
import { StatusBadge } from "@/components/shared/bits";
import { StatusBanner, useAsync } from "./partner-ui";

import OverviewSection from "./overview-section";
import OffersSection from "./offers-section";
import BookingsSection from "./bookings-section";
import ValidateSection from "./validate-section";
import PayoutsSection from "./payouts-section";
import ReviewsSection from "./reviews-section";
import ProfileSection from "./profile-section";
import HelpSection from "./help-section";

// ─── Partner Portal shell: header, status banner, sidebar nav, sections ──────

export interface PortalSectionProps {
  agencyStatus: string;
  statusReason: string | null;
  refreshSession: () => Promise<void>;
  goTo: (section: string) => void;
}

const NAV: Array<{ key: string; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "offers", label: "My offers", icon: Tags },
  { key: "bookings", label: "Bookings", icon: CalendarCheck },
  { key: "validate", label: "Validate voucher", icon: ScanLine },
  { key: "payouts", label: "Payouts", icon: Wallet },
  { key: "reviews", label: "Reviews", icon: Star },
  { key: "profile", label: "Profile", icon: Building2 },
  { key: "help", label: "Help & reports", icon: CircleHelp },
];

function statusBanner(status: string, reason: string | null, goTo: (s: string) => void) {
  switch (status) {
    case "PENDING":
      return (
        <StatusBanner
          tone="amber"
          title="Application under review"
          body="Our team is verifying your details — most reviews complete within 2 business days. You can prepare offers and profile updates now."
        />
      );
    case "CHANGES_REQUESTED":
      return (
        <StatusBanner
          tone="amber"
          title="Changes requested on your application"
          body={reason ?? "The MediSave team requested edits before approval. Update the highlighted details and resubmit."}
          action={
            <button
              onClick={() => goTo("profile")}
              className="h-10 rounded-full bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700"
            >
              Review your profile
            </button>
          }
        />
      );
    case "REJECTED":
      return (
        <StatusBanner
          tone="red"
          title="Application not approved"
          body={reason ?? "Your application was not approved this time. You can update your details and submit again."}
          action={
            <button
              onClick={() => goTo("profile")}
              className="h-10 rounded-full bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Update & resubmit
            </button>
          }
        />
      );
    case "SUSPENDED":
      return (
        <StatusBanner
          tone="red"
          title="Account suspended"
          body={reason ?? "Your agency account is suspended. New bookings and redemptions are paused — contact support to resolve this."}
        />
      );
    case "DRAFT":
      return (
        <StatusBanner
          tone="info"
          title="Finish setting up your agency"
          body="Complete your profile and submit it for approval to start publishing offers on MediSave."
          action={
            <button
              onClick={() => goTo("profile")}
              className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              Complete profile
            </button>
          }
        />
      );
    default:
      return null;
  }
}

export default function PartnerPortal({ section = "overview" }: { section?: string }) {
  const { user, agency, refreshSession } = useApp();
  const valid = new Set(NAV.map((n) => n.key));
  const active = valid.has(section) ? section : "overview";
  const goTo = React.useCallback((s: string) => navigate(`/partner/${s}`), []);

  const status = agency?.status ?? "DRAFT";
  const approved = status === "APPROVED";

  // AgencyBrief carries no statusReason — fetch it only when a reason-bearing status is active.
  const needsReason = status === "CHANGES_REQUESTED" || status === "REJECTED" || status === "SUSPENDED";
  const { data: overviewForReason } = useAsync(
    React.useCallback(async () => {
      if (!needsReason) return { agency: { statusReason: null as string | null } };
      return api.get<{ agency: { statusReason: string | null } }>("/api/partner/overview");
    }, [needsReason]),
    [needsReason]
  );
  const statusReason = needsReason ? overviewForReason?.agency.statusReason ?? null : null;

  const sectionProps: PortalSectionProps = { agencyStatus: status, statusReason, refreshSession, goTo };

  const renderSection = () => {
    switch (active) {
      case "offers":
        return <OffersSection {...sectionProps} />;
      case "bookings":
        return <BookingsSection />;
      case "validate":
        return <ValidateSection />;
      case "payouts":
        return <PayoutsSection />;
      case "reviews":
        return <ReviewsSection />;
      case "profile":
        return <ProfileSection {...sectionProps} />;
      case "help":
        return <HelpSection />;
      case "overview":
      default:
        return <OverviewSection goTo={goTo} />;
    }
  };

  return (
    <div className="section-gray min-h-[70vh]">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Portal header */}
        <header className="card-soft flex flex-wrap items-center gap-4 p-4 sm:p-5">
          {agency?.logoUrl ? (
            <img
              src={agency.logoUrl}
              alt={`${agency.name} display picture`}
              className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-sm"
            />
          ) : (
            <span
              aria-hidden
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-teal-600 to-teal-700 text-base font-bold text-white shadow-sm"
            >
              {agency?.logoText ?? "MS"}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold text-foreground sm:text-xl">{agency?.name ?? user?.name ?? "Partner portal"}</h1>
              {agency?.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified
                </span>
              )}
              <StatusBadge status={status} />
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              Agency partner portal{!approved && " — some actions unlock after approval"}
            </p>
          </div>
        </header>

        {statusBanner(status, statusReason, goTo)}

        {/* Mobile nav chips + desktop sidebar layout */}
        <div className="mt-5 flex flex-col gap-5 lg:flex-row">
          <nav aria-label="Portal sections" className="lg:w-56 lg:shrink-0">
            {/* Mobile: horizontal scroll chips */}
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden" role="tablist">
              {NAV.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={active === key}
                  onClick={() => goTo(key)}
                  className={cn(
                    "flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition",
                    active === key
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-card text-foreground hover:bg-accent"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
            {/* Desktop: sticky vertical nav */}
            <div className="hidden lg:block">
              <div className="card-soft sticky top-24 space-y-1 p-2">
                {NAV.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    onClick={() => goTo(key)}
                    aria-current={active === key ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition",
                      active === key ? "bg-accent text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
                    {label}
                  </button>
                ))}
                {!approved && (
                  <div className="mt-2 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-700">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    Creating offers unlocks once your agency is approved.
                  </div>
                )}
              </div>
            </div>
          </nav>

          <main className="min-w-0 flex-1" aria-live="polite">
            {renderSection()}
          </main>
        </div>
      </div>
    </div>
  );
}
