"use client";

import * as React from "react";
import QRCode from "qrcode";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  BadgePercent, CalendarCheck2, CalendarClock, CalendarDays, Camera, Check, CheckCircle2, ChevronRight,
  Compass, Copy, CreditCard, Heart, House, LayoutGrid, LifeBuoy, Loader2, LogOut, Mail, MapPin,
  Phone, PiggyBank, QrCode, ReceiptText, Send, Settings, Share2, ShieldCheck, Trash2, UserRound, Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { BRAND } from "@/config/brand";
import { api } from "@/lib/client/api";
import { navigate, useHashRoute } from "@/lib/client/router";
import { useApp } from "@/lib/client/store";
import { avatarFor, avatarToneFor, initialsFor, productFor } from "@/lib/imagery";
import {
  CardSkeleton, EmptyState, ErrorState, PayLabels, SectionHeading, StatusBadge,
} from "@/components/shared/bits";
import { AgencyCard, OfferCard, useSaved, type AgencyCardData, type OfferCardData } from "@/components/shared/cards";
import { BrandLogo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ReviewDialog } from "./ReviewDialog";

// ─── Customer account: bookings · saved · savings · card · profile · support · menu ──

type Section = "bookings" | "saved" | "savings" | "card" | "family" | "profile" | "support" | "menu";
type BookingTab = "ACTIVE_VOUCHERS" | "UPCOMING" | "COMPLETED" | "CANCELLED";

/** Storyboard motion: critically damped spring, no overshoot */
const SPRING = { type: "spring" as const, bounce: 0, duration: 0.4 };

const SECTIONS: Array<{ key: Section; label: string; long: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "bookings", label: "Bookings", long: "My Bookings", icon: CalendarCheck2 },
  { key: "saved", label: "Saved", long: "Saved", icon: Heart },
  { key: "savings", label: "Savings", long: "My Savings", icon: PiggyBank },
  { key: "card", label: "Card", long: "MediSave Card", icon: QrCode },
  { key: "family", label: "Family", long: "My Family", icon: Users },
  { key: "profile", label: "Profile", long: "Profile & Settings", icon: UserRound },
  { key: "support", label: "Support", long: "Help & Support", icon: LifeBuoy },
  { key: "menu", label: "Menu", long: "Menu", icon: LayoutGrid },
];

const BOOKING_TABS: Array<{ key: BookingTab; label: string }> = [
  { key: "ACTIVE_VOUCHERS", label: "Active vouchers" },
  { key: "UPCOMING", label: "Upcoming" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
];

interface BookingListItem {
  id: string;
  reference: string;
  status: string;
  payRoute: string;
  paymentStatus: string;
  visitDate?: string | null;
  agency: {
    id: string; slug: string; name: string; verified: boolean; logoText: string | null;
    category?: { name: string; slug: string; icon: string } | null;
    locality?: { name: string } | null; city?: { name: string } | null;
  };
  offer: { title: string; expiresAt: string; payRoute: string };
  voucher: { code: string; status: string; expiresAt: string } | null;
  originalPrice: number;
  finalAmount: number;
  totalCharged: number;
  hasReview: boolean;
  createdAt: string;
  redeemedAt: string | null;
  cancelledAt: string | null;
}

interface ProfileData {
  user: { id: string; name: string; email: string; phone: string | null; createdAt: string; emailConsent: boolean; whatsappConsent: boolean };
  profile: { city: string | null; communication: string; address: string | null; avatarUrl?: string | null } | null;
}

/** Booking statuses that count towards savings (client-side derivation from existing data) */
const SAVINGS_STATUSES = ["CONFIRMED", "RESERVED", "REDEEMED", "COMPLETED"];

function fmtDate(iso: string | Date, withYear = true): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}

function fmtMonthYear(iso: string | Date): string {
  return new Date(iso).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

function copyCode(code: string, label = "Code") {
  navigator.clipboard.writeText(code).then(() => toast.success(`${label} ${code} copied`));
}

/** Format a stored phone (may already carry +91/91 prefix) as +91 XXXXX XXXXX */
function fmtPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  const last10 = digits.slice(-10);
  return last10.length === 10 ? `+91 ${last10}` : raw.startsWith("+") ? raw : `+91 ${raw}`;
}

function bookingThumb(b: BookingListItem): string | null {
  return b.agency.category?.icon ? productFor(b.agency.category.icon) : null;
}

export default function AccountPage({ section = "bookings" }: { section?: string }) {
  const { user } = useApp();
  const route = useHashRoute();
  const active: Section = (SECTIONS.some((s) => s.key === section) ? section : "bookings") as Section;
  const [profileData, setProfileData] = React.useState<ProfileData | null>(null);

  React.useEffect(() => {
    let alive = true;
    api.get<ProfileData>("/api/customer/profile")
      .then((d) => alive && setProfileData(d))
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, []);

  const firstName = user?.name.split(" ")[0] ?? "there";
  const phone = profileData?.user?.phone ?? user?.phone ?? null;

  // Live-update every avatar on the account page right after a photo upload
  const handleAvatarChange = React.useCallback((url: string) => {
    setProfileData((p) => (p ? { ...p, profile: { ...(p.profile ?? { city: null, communication: "EMAIL", address: null }), avatarUrl: url } } : p));
  }, []);
  const subline = [
    fmtPhone(phone),
    profileData?.user?.createdAt ? `Member since ${fmtDate(profileData.user.createdAt)}` : null,
  ].filter(Boolean).join("  ·  ");

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      {/* Greeting header (storyboard 21) */}
      <header className="mb-6 flex items-center gap-4">
        <MemberAvatar name={user?.name ?? "Member"} src={profileData?.profile?.avatarUrl} className="h-14 w-14 sm:h-16 sm:w-16" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="navy-heading text-xl sm:text-2xl">Hi {firstName}</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">
              <ShieldCheck className="h-3.5 w-3.5" /> MediSave Member
            </span>
          </div>
          <p className="mt-1 truncate text-sm text-muted-foreground">{subline || "Your MediSave account"}</p>
        </div>
      </header>

      {/* Mobile section chips */}
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden" role="tablist" aria-label="Account sections">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={active === s.key}
            onClick={() => navigate(`/account/${s.key}`, { replace: true })}
            className={cn(
              "pressable flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition",
              active === s.key ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground hover:text-foreground"
            )}
          >
            <s.icon className="h-4 w-4" /> {s.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[232px_1fr]">
        {/* Desktop side nav */}
        <nav aria-label="Account sections" className="hidden self-start lg:block">
          <div className="card-soft space-y-1 p-2">
            {SECTIONS.map((s) => (
              <button
                key={s.key}
                onClick={() => navigate(`/account/${s.key}`, { replace: true })}
                aria-current={active === s.key ? "page" : undefined}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold transition",
                  active === s.key ? "bg-accent text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <s.icon className="h-4.5 w-4.5" /> {s.long}
                <ChevronRight className={cn("ml-auto h-4 w-4 transition", active === s.key ? "opacity-100" : "opacity-0")} />
              </button>
            ))}
          </div>
        </nav>

        <motion.div
          key={active}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING}
          className="min-w-0"
        >
          {active === "bookings" && <BookingsSection routeKey={route.path} />}
          {active === "saved" && <SavedSection />}
          {active === "savings" && <SavingsSection />}
          {active === "card" && <CardSection profileData={profileData} />}
          {active === "family" && <FamilySection />}
          {active === "profile" && <ProfileSection data={profileData} onAvatarChange={handleAvatarChange} />}
          {active === "support" && <SupportSection />}
          {active === "menu" && <MenuSection profileData={profileData} />}
        </motion.div>
      </div>
    </div>
  );
}

// ── Shared member avatar (photo when known persona, initials disc otherwise) ──

export function MemberAvatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const resolved = src || avatarFor(name);
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full object-cover shadow-sm ring-2 ring-accent",
        resolved ? "overflow-hidden" : avatarToneFor(name),
        className ?? "h-14 w-14"
      )}
      role="img"
      aria-label={`Profile photo of ${name}`}
    >
      {/* Absolute fill: keeps portrait photos inside the disc (h-full alone lets
          grid centering inflate the img past the wrapper → faces get sliced). */}
      {resolved ? <img src={resolved} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-top" /> : <span className="text-base font-bold">{initialsFor(name)}</span>}
    </span>
  );
}

// ── Bookings ──────────────────────────────────────────────────────────────────

function BookingsSection({ routeKey }: { routeKey: string }) {
  const [tab, setTab] = React.useState<BookingTab>("ACTIVE_VOUCHERS");
  const [lists, setLists] = React.useState<Partial<Record<BookingTab, BookingListItem[]>>>({});
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading");
  const [reviewFor, setReviewFor] = React.useState<BookingListItem | null>(null);

  const load = React.useCallback(async () => {
    setState("loading");
    try {
      const results = await Promise.all(
        BOOKING_TABS.map(async (t) => {
          const d = await api.get<{ bookings: BookingListItem[] }>(`/api/bookings?tab=${t.key}`);
          return [t.key, d.bookings] as const;
        })
      );
      setLists(Object.fromEntries(results));
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  // Deep-link support: /account/bookings?tab=COMPLETED (kept simple — hash query)
  React.useEffect(() => {
    const t = new URLSearchParams(routeKey.split("?")[1] ?? "").get("tab");
    if (t && BOOKING_TABS.some((b) => b.key === t)) setTab(t as BookingTab);
  }, [routeKey]);

  const items = lists[tab] ?? [];

  function updateBooking(reference: string, patch: Partial<BookingListItem>) {
    setLists((prev) => {
      const next: Partial<Record<BookingTab, BookingListItem[]>> = {};
      for (const [k, arr] of Object.entries(prev)) {
        next[k as BookingTab] = (arr ?? []).map((b) => (b.reference === reference ? { ...b, ...patch } : b));
      }
      return next;
    });
  }

  return (
    <div>
      <SectionHeading title="My Bookings" sub="Vouchers, reservations and visit history in one place." />

      {/* Storyboard segmented tabs with live counts */}
      <div
        className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-secondary p-1"
        role="tablist"
        aria-label="Booking filters"
      >
        {BOOKING_TABS.map((t) => {
          const count = lists[t.key]?.length;
          const sel = tab === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={sel}
              onClick={() => setTab(t.key)}
              className={cn(
                "pressable flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition",
                sel ? "bg-white text-primary shadow-[0_1px_3px_rgba(6,44,28,0.12)]" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-xs font-bold",
                  sel ? "bg-accent text-accent-foreground" : "bg-white/70 text-muted-foreground"
                )}
              >
                {count ?? "–"}
              </span>
            </button>
          );
        })}
      </div>

      {state === "loading" ? (
        <div className="space-y-3">
          <CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
      ) : state === "error" ? (
        <ErrorState title="Could not load your bookings" body="Check your connection and try again." onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={tab === "CANCELLED" ? CalendarClock : CalendarCheck2}
          title={
            tab === "ACTIVE_VOUCHERS" ? "No active vouchers yet"
            : tab === "UPCOMING" ? "No upcoming bookings"
            : tab === "COMPLETED" ? "No completed visits yet"
            : "Nothing cancelled"
          }
          body={
            tab === "CANCELLED"
              ? "That's a good thing — your plans are all on track."
              : "Browse verified agencies near you and book your first offer in minutes."
          }
          action={
            tab !== "CANCELLED" ? (
              <Button onClick={() => navigate("/search")} className="min-h-11 rounded-xl px-6">Explore offers</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((b) => (
            <BookingCard key={b.id} booking={b} tab={tab} onReview={() => setReviewFor(b)} />
          ))}
        </div>
      )}

      <ReviewDialog
        open={!!reviewFor}
        onOpenChange={(v) => !v && setReviewFor(null)}
        reference={reviewFor?.reference ?? ""}
        agencyName={reviewFor?.agency.name}
        onSubmitted={() => {
          if (reviewFor) updateBooking(reviewFor.reference, { hasReview: true });
          setReviewFor(null);
        }}
      />
    </div>
  );
}

function BookingCard({ booking: b, tab, onReview }: { booking: BookingListItem; tab: BookingTab; onReview: () => void }) {
  const voucher = b.voucher;
  const activeVoucher = !!voucher && voucher.status === "ACTIVE";
  const thumb = bookingThumb(b);

  // Date chip: planned visit if the payload carries one, else the most relevant date
  const dateLine = b.visitDate
    ? `Visit ${fmtDate(b.visitDate)}`
    : activeVoucher && voucher
      ? `Valid till ${fmtDate(voucher.expiresAt)}`
      : b.redeemedAt
        ? `Visited ${fmtDate(b.redeemedAt)}`
        : b.cancelledAt
          ? `Cancelled ${fmtDate(b.cancelledAt)}`
          : `Booked ${fmtDate(b.createdAt)}`;

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => navigate(`/booking/${b.reference}`)}
      onKeyDown={(e) => e.key === "Enter" && navigate(`/booking/${b.reference}`)}
      className="card-soft pressable group cursor-pointer p-4 transition hover:shadow-lg sm:p-5"
    >
      <div className="flex items-start gap-3.5">
        {/* Leading rounded-2xl image thumb (offer imagery, else agency monogram) */}
        <span className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-secondary sm:h-[4.5rem] sm:w-[4.5rem]">
          {thumb ? (
            <img src={thumb} alt="" aria-hidden className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <span className="grid h-full w-full place-items-center text-sm font-bold text-primary">{b.agency.logoText ?? "MS"}</span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 text-sm font-semibold text-foreground group-hover:text-primary">{b.offer.title}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {b.agency.name} · {b.agency.locality?.name ?? b.agency.city?.name ?? "Verified partner"}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={b.status} />
            <PayLabels payRoute={b.payRoute} />
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="text-base font-bold text-foreground">{formatINR(b.finalAmount)}</span>
          {b.originalPrice > b.finalAmount && <span className="text-xs line-through opacity-50">{formatINR(b.originalPrice)}</span>}
          <ChevronRight className="mt-auto h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5" /> {dateLine}
        </p>
        <div className="flex items-center gap-2">
          {activeVoucher && voucher && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                copyCode(voucher.code, "Voucher");
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1 font-mono text-xs font-bold tracking-wide text-foreground transition hover:bg-accent"
              aria-label={`Copy voucher code ${voucher.code}`}
            >
              {voucher.code} <Copy className="h-3 w-3" />
            </button>
          )}
          {tab === "COMPLETED" && !b.hasReview && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onReview();
              }}
              className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              <ReceiptText className="h-3.5 w-3.5" /> Rate your experience
            </button>
          )}
          {tab === "COMPLETED" && b.hasReview && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Reviewed
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── My Family (storyboard 20 — members you book care for) ─────────────────

interface FamilyMember {
  id: string;
  name: string;
  relation: string;
}

const RELATIONS = ["Spouse", "Son", "Daughter", "Parent", "Sibling", "Other"];

function FamilySection() {
  const { user } = useApp();
  const [members, setMembers] = React.useState<FamilyMember[] | null>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading");
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState("");
  const [relation, setRelation] = React.useState(RELATIONS[0]);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setState("loading");
    try {
      const d = await api.get<{ members: FamilyMember[] }>("/api/customer/family");
      setMembers(d.members);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function addMember() {
    if (name.trim().length < 2) {
      toast.error("Please enter the family member's name.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/customer/family", { name: name.trim(), relation });
      toast.success(`${name.trim()} added to your family`);
      setName("");
      setRelation(RELATIONS[0]);
      setAdding(false);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add family member.");
    } finally {
      setSaving(false);
    }
  }

  async function removeMember(m: FamilyMember) {
    try {
      await api.del(`/api/customer/family?id=${encodeURIComponent(m.id)}`);
      toast.success(`${m.name} removed`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not remove family member.");
    }
  }

  if (state === "loading") {
    return (
      <div className="space-y-3">
        <CardSkeleton /><CardSkeleton /><CardSkeleton />
      </div>
    );
  }
  if (state === "error") {
    return <ErrorState title="Could not load your family" body="Check your connection and try again." onRetry={load} />;
  }

  return (
    <div>
      <SectionHeading title="My Family" sub="The people you book care for — all savings in one place." />

      {/* Primary member (you) — storyboard shows the photo avatar first */}
      <div className="card-soft flex items-center gap-3.5 p-4 sm:p-5">
        <MemberAvatar name={user?.name ?? "Member"} className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{user?.name}</p>
          <p className="text-xs text-muted-foreground">Primary Member</p>
        </div>
        <span className="tone-success shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold">You</span>
      </div>

      {/* Members */}
      {(members ?? []).map((m) => (
        <div key={m.id} className="card-soft mt-3 flex items-center gap-3.5 p-4 sm:p-5">
          <span
            className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-full text-base font-bold", avatarToneFor(m.name))}
            role="img"
            aria-label={`${m.name}, ${m.relation}`}
          >
            {initialsFor(m.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{m.name}</p>
            <p className="text-xs text-muted-foreground">{m.relation}</p>
          </div>
          <button
            onClick={() => removeMember(m)}
            aria-label={`Remove ${m.name} from family`}
            className="pressable grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}

      {/* Add member — inline form (storyboard dashed add-card) */}
      {adding ? (
        <div className="mt-3 rounded-2xl border-2 border-dashed border-primary/30 bg-accent/40 p-4 sm:p-5">
          <p className="text-sm font-semibold text-foreground">Add family member</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_150px]">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              aria-label="Family member name"
              className="h-12 rounded-xl border-0 bg-white"
              maxLength={60}
            />
            <Select value={relation} onValueChange={setRelation}>
              <SelectTrigger aria-label="Relation" className="h-12 rounded-xl border-0 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                {RELATIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="mt-3 flex gap-2">
            <Button onClick={addMember} disabled={saving} className="min-h-11 rounded-full px-6 font-semibold">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" />}
              {saving ? "Adding…" : "Add member"}
            </Button>
            <Button variant="outline" onClick={() => { setAdding(false); setName(""); }} className="min-h-11 rounded-full px-6 font-semibold">
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="pressable mt-3 flex min-h-[4.5rem] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-primary/30 bg-accent/30 text-sm font-semibold text-primary transition hover:border-primary/50 hover:bg-accent/60"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-white"><Users className="h-4 w-4" /></span>
          Add Family Member
        </button>
      )}

      <div className="card-soft mt-6 flex items-start gap-3.5 p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-success-soft">
          <ShieldCheck className="h-5 w-5 text-success" />
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">One wallet for the whole family</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Book checkups, consults and pharmacy picks for every member — all their savings roll up into your MediSave total.
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Saved ─────────────────────────────────────────────────────────────────────

interface SavedPayload {
  agencies: Array<{ savedId: string; agency: AgencyCardData; topOffers: OfferCardData[] }>;
  offers: Array<{ savedId: string; offer: OfferCardData }>;
}

function SavedSection() {
  const { savedIds, toggle } = useSaved();
  const [data, setData] = React.useState<SavedPayload | null>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading");

  const load = React.useCallback(async () => {
    setState("loading");
    try {
      const d = await api.get<SavedPayload>("/api/saved");
      setData(d);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleToggle(type: "AGENCY" | "OFFER", id: string) {
    await toggle(type, id);
    // Refresh the list so unsaved items drop out
    load();
  }

  if (state === "loading") {
    return (
      <div className="space-y-3">
        <CardSkeleton /><CardSkeleton /><CardSkeleton />
      </div>
    );
  }
  if (state === "error") {
    return <ErrorState title="Could not load your saved items" body="Check your connection and try again." onRetry={load} />;
  }

  const agencies = data?.agencies ?? [];
  const offers = data?.offers ?? [];

  if (agencies.length === 0 && offers.length === 0) {
    return (
      <EmptyState
        icon={Heart}
        title="Nothing saved yet"
        body="Tap the heart on any agency or offer to keep it here for quick booking later."
        action={<Button onClick={() => navigate("/search")} className="min-h-11 rounded-xl px-6">Explore offers</Button>}
      />
    );
  }

  return (
    <div className="space-y-8">
      {offers.length > 0 && (
        <div>
          <SectionHeading title={`Saved offers (${offers.length})`} sub="Offers you hearted — grab them before they expire." />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {offers.map(({ savedId, offer }) => (
              <OfferCard key={savedId} offer={offer} saved={savedIds.has(offer.id)} onSaveToggle={handleToggle} />
            ))}
          </div>
        </div>
      )}
      {agencies.length > 0 && (
        <div>
          <SectionHeading title={`Saved agencies (${agencies.length})`} sub="Your favourite verified partners." />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {agencies.map(({ savedId, agency, topOffers }) => (
              <AgencyCard
                key={savedId}
                agency={{ ...agency, topOffers }}
                saved={savedIds.has(agency.id)}
                onSaveToggle={handleToggle}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── My Savings (storyboard 19 — computed client-side from existing bookings) ──

function SavingsSection() {
  const [bookings, setBookings] = React.useState<BookingListItem[] | null>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading");

  const load = React.useCallback(async () => {
    setState("loading");
    try {
      const d = await api.get<{ bookings: BookingListItem[] }>("/api/bookings?tab=ALL");
      setBookings(d.bookings);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const qualified = React.useMemo(
    () =>
      (bookings ?? [])
        .filter((b) => SAVINGS_STATUSES.includes(b.status) && b.originalPrice - b.finalAmount > 0)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [bookings]
  );
  const totalSavings = React.useMemo(
    () => qualified.reduce((sum, b) => sum + (b.originalPrice - b.finalAmount), 0),
    [qualified]
  );

  if (state === "loading") {
    return (
      <div className="space-y-3">
        <CardSkeleton /><CardSkeleton /><CardSkeleton />
      </div>
    );
  }
  if (state === "error") {
    return <ErrorState title="Could not load your savings" body="Check your connection and try again." onRetry={load} />;
  }

  if (qualified.length === 0) {
    return (
      <div>
        <SectionHeading title="My Savings" sub="Every booking through MediSave keeps money in your pocket." />
        <EmptyState
          icon={PiggyBank}
          title="No savings yet"
          body="Book any verified offer through MediSave and your discount shows up here automatically."
          action={<Button onClick={() => navigate("/search")} className="min-h-11 rounded-xl px-6">Explore offers</Button>}
        />
      </div>
    );
  }

  return (
    <div>
      <SectionHeading title="My Savings" sub="Every booking through MediSave keeps money in your pocket." />

      {/* Savings hero (storyboard 19) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING}
        className="brand-gradient relative overflow-hidden rounded-3xl p-6 text-white sm:p-8"
      >
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -right-2 top-12 h-24 w-24 rounded-full bg-white/10" />
        <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-80">Total Savings</p>
        <p className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">{formatINR(totalSavings)}</p>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="text-sm font-semibold">Keep going!</p>
          <p className="text-xs opacity-75">Savings across {qualified.length} booking{qualified.length === 1 ? "" : "s"}</p>
        </div>
      </motion.div>

      {/* Savings history */}
      <h3 className="navy-heading mt-8 text-lg">Savings History</h3>
      <div className="card-soft mt-3 max-h-[28rem] divide-y divide-border/70 overflow-y-auto scrollbar-thin">
        {qualified.map((b) => {
          const saved = b.originalPrice - b.finalAmount;
          const thumb = bookingThumb(b);
          return (
            <button
              key={b.id}
              onClick={() => navigate(`/booking/${b.reference}`)}
              className="pressable flex w-full items-center gap-3.5 p-4 text-left transition hover:bg-secondary/50 sm:px-5"
            >
              <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-accent">
                {thumb ? (
                  <img src={thumb} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-top" loading="lazy" />
                ) : (
                  <PiggyBank className="h-5 w-5 text-primary" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{b.offer.title}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {b.agency.name} · {fmtMonthYear(b.createdAt)}
                </span>
              </span>
              <span className="shrink-0 text-sm font-bold text-primary">+{formatINR(saved)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── MediSave Card (storyboard 17) ─────────────────────────────────────────────

function CardSection({ profileData }: { profileData: ProfileData | null }) {
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading");
  const [bookings, setBookings] = React.useState<BookingListItem[]>([]);
  const [memberQr, setMemberQr] = React.useState<string | null>(null);
  const [sharing, setSharing] = React.useState(false);

  const memberId = profileData?.user?.id ?? "";
  const memberName = profileData?.user?.name ?? "Member";
  const memberPhone = profileData?.user?.phone ?? null;

  const load = React.useCallback(async () => {
    setState("loading");
    try {
      const d = await api.get<{ bookings: BookingListItem[] }>("/api/bookings?tab=ALL");
      setBookings(d.bookings);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  // Member identity QR — payload "member:{userId}"
  React.useEffect(() => {
    if (!memberId) return;
    let alive = true;
    QRCode.toDataURL(`member:${memberId}`, { width: 256, margin: 1 })
      .then((url) => alive && setMemberQr(url))
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [memberId]);

  const activeVouchers = bookings.filter((b) => b.voucher && b.voucher.status === "ACTIVE");

  async function shareCard() {
    setSharing(true);
    const text = `${memberName} — MediSave Member\nShow this card at partner clinics in ${BRAND.serviceCity} to avail genuine discounts.\n\nMember ID: ${memberId}\n\n${BRAND.name}: ${BRAND.tagline}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: `${BRAND.name} Member Card`, text });
        return;
      }
      throw new Error("share-unsupported");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // user closed the share sheet
      try {
        await navigator.clipboard.writeText(text);
        toast.success("Card details copied — paste it anywhere");
      } catch {
        toast.error("Could not share the card. Please try again.");
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <div>
      <SectionHeading title="MediSave Card" sub="Your member identity at every partner clinic." />

      {/* Dark member card (storyboard 17) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING}
        className="brand-gradient-sheen relative overflow-hidden rounded-3xl p-6 text-white shadow-[0_16px_40px_-16px_rgba(6,44,28,0.45)] sm:p-7"
      >
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -right-2 top-12 h-24 w-24 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -bottom-16 -left-12 h-44 w-44 rounded-full bg-white/10" />

        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <BrandLogo size="sm" dark />
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] opacity-75">MediSave Member</p>
            <p className="mt-1 truncate text-lg font-bold">{memberName}</p>
            {memberPhone && <p className="mt-0.5 text-xs opacity-80">{fmtPhone(memberPhone)}</p>}
          </div>
          <div className="shrink-0 rounded-2xl bg-white p-2 shadow-sm">
            {memberQr ? (
              <img src={memberQr} alt={`Member QR code for ${memberName}`} className="h-20 w-20 sm:h-24 sm:w-24" />
            ) : (
              <div className="grid h-20 w-20 place-items-center sm:h-24 sm:w-24" aria-hidden>
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>
        </div>
        <p className="relative mt-5 max-w-sm text-xs leading-relaxed opacity-80">
          Show this QR at partner clinics to avail MediSave discounts.
        </p>
      </motion.div>

      {/* Card actions */}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button onClick={shareCard} disabled={sharing} variant="outline" className="min-h-11 rounded-xl font-semibold">
          <Share2 className="h-4 w-4" /> Share Card
        </Button>
        <Button onClick={() => navigate("/account/bookings")} className="min-h-11 rounded-xl font-semibold">
          <CalendarCheck2 className="h-4 w-4" /> View active vouchers
        </Button>
      </div>

      {/* Active vouchers with live QRs (read-only) */}
      <h3 className="navy-heading mt-8 text-lg">Active vouchers</h3>
      {state === "loading" ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CardSkeleton /><CardSkeleton />
        </div>
      ) : state === "error" ? (
        <div className="mt-3">
          <ErrorState title="Could not load your vouchers" body="Check your connection and try again." onRetry={load} />
        </div>
      ) : activeVouchers.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            icon={CreditCard}
            title="No active vouchers right now"
            body="Book an offer and your live vouchers — each with a scannable QR — appear here."
            action={<Button onClick={() => navigate("/search")} className="min-h-11 rounded-xl px-6">Explore offers</Button>}
          />
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {activeVouchers.map((b) => (
            <MiniVoucherCard key={b.id} booking={b} />
          ))}
        </div>
      )}
    </div>
  );
}

function MiniVoucherCard({ booking: b }: { booking: BookingListItem }) {
  const voucher = b.voucher;
  if (!voucher) return null;
  return (
    <div className="card-soft flex items-center gap-3.5 p-4">
      <VoucherQr code={voucher.code} className="h-20 w-20 shrink-0 rounded-xl border border-border bg-white p-1" />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">{b.offer.title}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{b.agency.name}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            onClick={() => copyCode(voucher.code, "Voucher")}
            className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-secondary px-2 py-1 font-mono text-xs font-bold tracking-wide text-foreground transition hover:bg-accent"
            aria-label={`Copy voucher code ${voucher.code}`}
          >
            {voucher.code} <Copy className="h-3 w-3" />
          </button>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarDays className="h-3 w-3" /> Valid till {fmtDate(voucher.expiresAt)}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Client-side QR for a voucher code (same pattern as BookingSuccessPage) */
function VoucherQr({ code, className }: { code: string; className?: string }) {
  const [qr, setQr] = React.useState<string | null>(null);
  React.useEffect(() => {
    let alive = true;
    QRCode.toDataURL(code, { width: 128, margin: 1 })
      .then((url) => alive && setQr(url))
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [code]);
  if (qr) return <img src={qr} alt={`QR code for voucher ${code}`} className={className} />;
  return (
    <div className={cn("grid place-items-center", className)} aria-hidden>
      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
    </div>
  );
}

// ── Profile & Settings (storyboard 21) ────────────────────────────────────────

const COMM_OPTIONS = [
  { value: "EMAIL", label: "Email only" },
  { value: "SMS", label: "SMS only" },
  { value: "WHATSAPP", label: "WhatsApp only" },
  { value: "ALL", label: "All channels" },
  { value: "NONE", label: "No updates (transactional only)" },
];

function ProfileSection({ data, onAvatarChange }: { data: ProfileData | null; onAvatarChange?: (url: string) => void }) {
  const { refreshSession, user } = useApp();
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [city, setCity] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [communication, setCommunication] = React.useState("EMAIL");
  const [emailConsent, setEmailConsent] = React.useState(true);
  const [whatsappConsent, setWhatsappConsent] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [seeded, setSeeded] = React.useState(false);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const photoInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (data && !seeded) {
      setName(data.user.name ?? "");
      setPhone(data.user.phone ?? "");
      setCity(data.profile?.city ?? BRAND.serviceCity);
      setAddress(data.profile?.address ?? "");
      setCommunication(data.profile?.communication ?? "EMAIL");
      setEmailConsent(data.user.emailConsent ?? true);
      setWhatsappConsent(data.user.whatsappConsent ?? false);
      setSeeded(true);
    }
  }, [data, seeded]);

  async function save() {
    if (name.trim().length < 2) {
      toast.error("Please enter your full name.");
      return;
    }
    if (phone && !/^[6-9]\d{9}$/.test(phone.replace(/[\s-]|\+91/g, ""))) {
      toast.error("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setSaving(true);
    try {
      await api.put("/api/customer/profile", {
        name: name.trim(),
        phone: phone.replace(/[\s-]|\+91/g, ""),
        city: city || undefined,
        address: address || undefined,
        communication,
        emailConsent,
        whatsappConsent,
      });
      await refreshSession();
      toast.success("Profile updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  // Device photo upload → /api/uploads → stored as the customer's profile photo
  async function onPickPhoto(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    ev.target.value = ""; // allow re-picking the same file later
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Photo is too large — please pick one under 5 MB.");
      return;
    }
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { url } = await api.postForm<{ url: string }>("/api/uploads", fd);
      await api.put("/api/customer/profile", { avatarUrl: url });
      onAvatarChange?.(url);
      await refreshSession();
      toast.success("Profile photo updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload your photo.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  // v1 operates in Bangalore only — constrain visually, keep any legacy value visible
  const cityOptions = React.useMemo(() => {
    const opts: string[] = [BRAND.serviceCity];
    if (city && !opts.includes(city)) opts.push(city);
    return opts;
  }, [city]);

  if (!data) return <CardSkeleton />;

  const displayName = data.user.name ?? user?.name ?? "Member";

  return (
    <div className="space-y-6">
      <SectionHeading title="Profile & Settings" sub="How we reach you about bookings, vouchers and offers." />

      {/* Avatar header — upload a photo from the device to set as profile photo */}
      <div className="card-soft flex items-center gap-4 p-4 sm:p-5">
        <MemberAvatar name={displayName} src={data.profile?.avatarUrl} className="h-16 w-16" />
        <div className="min-w-0 flex-1">
          <p className="navy-heading text-lg">{displayName}</p>
          <p className="truncate text-sm text-muted-foreground">
            {data.user.phone ? fmtPhone(data.user.phone) : data.user.email}
          </p>
        </div>
        <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={onPickPhoto} aria-label="Upload profile photo from device" />
        <Button
          variant="outline"
          disabled={uploadingPhoto}
          onClick={() => photoInputRef.current?.click()}
          className="min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold"
        >
          {uploadingPhoto ? (
            <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Uploading…</>
          ) : (
            <><Camera className="h-4 w-4" aria-hidden /> Upload photo</>
          )}
        </Button>
      </div>

      {/* Edit profile */}
      <div className="card-soft p-5 sm:p-6">
        <h3 className="navy-heading flex items-center gap-2 text-base">
          <UserRound className="h-4.5 w-4.5 text-primary" /> Edit Profile
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pf-name">Full name</Label>
            <Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl" autoComplete="name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-phone">Mobile number</Label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-muted-foreground">+91</span>
              <Input
                id="pf-phone"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, ""))}
                placeholder="98765 43210"
                className="h-12 rounded-xl pl-11"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-city">City</Label>
            <Select value={city || undefined} onValueChange={setCity}>
              <SelectTrigger id="pf-city" className="h-12 rounded-xl">
                <SelectValue placeholder="Select your city" />
              </SelectTrigger>
              <SelectContent>
                {cityOptions.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" /> MediSave is live in {BRAND.serviceCity} — more cities coming soon.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-address">Address (optional)</Label>
            <Textarea id="pf-address" value={address} onChange={(e) => setAddress(e.target.value)} rows={2} placeholder="Flat, street, area — helps with home-collection services" className="rounded-xl" />
          </div>
        </div>

        <Button onClick={save} disabled={saving} className="mt-5 min-h-12 w-full rounded-xl text-base font-semibold sm:w-auto sm:px-8">
          {saving ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Saving…</> : "Save changes"}
        </Button>
      </div>

      {/* Notifications */}
      <div className="card-soft p-5 sm:p-6">
        <h3 className="navy-heading flex items-center gap-2 text-base">
          <ReceiptText className="h-4.5 w-4.5 text-primary" /> Notifications
        </h3>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="pf-comm">Communication preference</Label>
          <Select value={communication} onValueChange={setCommunication}>
            <SelectTrigger id="pf-comm" className="h-12 rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COMM_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="mt-5 space-y-3 rounded-xl bg-secondary/70 p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground">Email updates</p>
              <p className="text-xs text-muted-foreground">Offers, new agencies near you and reminders.</p>
            </div>
            <Switch checked={emailConsent} onCheckedChange={setEmailConsent} aria-label="Toggle email updates" />
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border/70 pt-3">
            <div>
              <p className="text-sm font-semibold text-foreground">WhatsApp updates</p>
              <p className="text-xs text-muted-foreground">Voucher codes and visit reminders on WhatsApp.</p>
            </div>
            <Switch checked={whatsappConsent} onCheckedChange={setWhatsappConsent} aria-label="Toggle WhatsApp updates" />
          </div>
        </div>
      </div>

      {/* Support shortcut */}
      <button
        onClick={() => navigate("/account/support")}
        className="card-soft pressable flex min-h-14 w-full items-center gap-3.5 p-4 text-left transition hover:shadow-md"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent">
          <LifeBuoy className="h-4.5 w-4.5 text-primary" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">Help & Support</span>
          <span className="block text-xs text-muted-foreground">Bookings, refunds and everything in between.</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      <div className="card-soft flex items-start gap-3.5 p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-success-soft">
          <ShieldCheck className="h-5 w-5 text-success" />
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">Your health data stays yours</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            We never ask for or store medical records, symptoms or prescriptions. MediSave handles only bookings, vouchers and payments.
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Support ───────────────────────────────────────────────────────────────────

const SUPPORT_CATEGORIES = ["Booking & vouchers", "Refund & cancellation", "Agency experience", "Payments & coupons", "Account & profile", "Other"];

function SupportSection() {
  const { user, boot } = useApp();
  const [subject, setSubject] = React.useState("");
  const [category, setCategory] = React.useState(SUPPORT_CATEGORIES[0]);
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [ticketNo, setTicketNo] = React.useState("");

  const settings = boot?.publicSettings;

  async function submit() {
    if (subject.trim().length < 3) {
      toast.error("Add a short subject so we can route your request.");
      return;
    }
    if (message.trim().length < 10) {
      toast.error("Please describe your issue in a little more detail (10+ characters).");
      return;
    }
    setSending(true);
    try {
      const res = await api.post<{ ticketNo: string }>("/api/public/leads", {
        kind: "SUPPORT",
        name: user?.name,
        email: user?.email,
        phone: user?.phone ?? undefined,
        subject: subject.trim(),
        message: message.trim(),
        category,
      });
      setTicketNo(res.ticketNo);
      toast.success(`Ticket ${res.ticketNo} created — we'll reply by email.`);
      setSubject("");
      setMessage("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not submit your request.");
    } finally {
      setSending(false);
    }
  }

  if (ticketNo) {
    return (
      <div className="space-y-6">
        <SectionHeading title="Support" sub="We're here for bookings, refunds and everything in between." />
        <div className="card-soft p-6 text-center sm:p-8">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-success-soft">
            <Check className="h-7 w-7 text-success" />
          </span>
          <h3 className="navy-heading mt-4 text-lg">Request received</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Your ticket number is <span className="font-mono font-bold text-foreground">{ticketNo}</span>. Our team replies within one business day.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="outline" onClick={() => setTicketNo("")} className="min-h-11 rounded-xl px-5">Submit another request</Button>
            <Button onClick={() => navigate("/account/bookings")} className="min-h-11 rounded-xl px-5">Back to bookings</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeading title="Support" sub="We're here for bookings, refunds and everything in between." />

      <div className="grid gap-3 sm:grid-cols-2">
        <a
          href={settings?.supportEmail ? `mailto:${settings.supportEmail}` : "#"}
          className="card-soft flex items-center gap-3.5 p-4 transition hover:shadow-md"
        >
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent"><Mail className="h-5 w-5 text-primary" /></span>
          <span>
            <span className="block text-sm font-semibold text-foreground">Email us</span>
            <span className="block text-sm text-muted-foreground">{settings?.supportEmail ?? "support@medisave.example"}</span>
          </span>
        </a>
        <a
          href={settings?.supportPhone ? `tel:${settings.supportPhone.replace(/\s/g, "")}` : "#"}
          className="card-soft flex items-center gap-3.5 p-4 transition hover:shadow-md"
        >
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent"><Phone className="h-5 w-5 text-primary" /></span>
          <span>
            <span className="block text-sm font-semibold text-foreground">Call us</span>
            <span className="block text-sm text-muted-foreground">{settings?.supportPhone ?? "+91 80000 00000"}</span>
          </span>
        </a>
      </div>

      <div className="card-soft p-5 sm:p-6">
        <h3 className="navy-heading text-lg">Send a request</h3>
        <div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sp-subject">Subject</Label>
              <Input id="sp-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Refund status for MS-2024-XXXX" className="h-12 rounded-xl" maxLength={120} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-category">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="sp-category" className="h-12 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SUPPORT_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sp-message">Message</Label>
            <Textarea id="sp-message" value={message} onChange={(e) => setMessage(e.target.value)} rows={5} placeholder="Tell us what happened — include your booking reference if you have one." className="rounded-xl" maxLength={2000} />
            <p className="text-right text-xs text-muted-foreground">{message.length}/2000</p>
          </div>
          <Button onClick={submit} disabled={sending} className="min-h-12 w-full rounded-xl text-base font-semibold sm:w-auto sm:px-8">
            {sending ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Sending…</> : <><Send className="h-4 w-4" /> Submit request</>}
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Please never share medical records or prescriptions with us — we don't need them and don't store them.
          </p>
        </div>
      </div>

      <div className="card-soft p-5">
        <p className="text-sm font-semibold text-foreground">Quick links</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { label: "Refund & Cancellation Policy", to: "/legal/refund" },
            { label: "Terms of Use", to: "/legal/terms" },
            { label: "Medical Disclaimer", to: "/legal/disclaimer" },
            { label: "Help Centre", to: "/legal/help" },
          ].map((l) => (
            <button
              key={l.to}
              onClick={() => navigate(l.to)}
              className="pressable min-h-11 rounded-xl border border-border bg-white px-4 text-sm font-medium text-foreground transition hover:border-primary/40 hover:text-primary"
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Menu (storyboard 22) ──────────────────────────────────────────────────────

interface MenuRow {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  sub?: string;
  onClick?: () => void;
  soon?: boolean;
}

const MENU_ROWS: MenuRow[] = [
  { label: "Home", icon: House, sub: "Back to the MediSave home feed", onClick: () => navigate("/") },
  { label: "Find Care", icon: Compass, sub: "Search verified agencies near you", onClick: () => navigate("/search") },
  { label: "Offers", icon: BadgePercent, sub: "All live discounts", onClick: () => navigate("/search") },
  { label: "My Bookings", icon: CalendarCheck2, sub: "Vouchers and visit history", onClick: () => navigate("/account/bookings") },
  { label: "My Savings", icon: PiggyBank, sub: "What you've saved so far", onClick: () => navigate("/account/savings") },
  { label: "MediSave Card", icon: QrCode, sub: "Your member QR and live vouchers", onClick: () => navigate("/account/card") },
  { label: "My Family", icon: Users, sub: "Book for your loved ones", onClick: () => navigate("/account/family") },
  { label: "Saved Offers", icon: Heart, sub: "Offers and agencies you hearted", onClick: () => navigate("/account/saved") },
  { label: "Help & Support", icon: LifeBuoy, sub: "We reply within one business day", onClick: () => navigate("/account/support") },
  { label: "Settings", icon: Settings, sub: "Profile, city and notifications", onClick: () => navigate("/account/profile") },
];

function MenuSection({ profileData }: { profileData: ProfileData | null }) {
  const { refreshSession, user } = useApp();
  const displayName = profileData?.user?.name ?? user?.name ?? "Member";
  const displayPhone = profileData?.user?.phone ?? user?.phone ?? null;

  // Existing sign-out handler (same flow as the site nav menu)
  async function signOutNow() {
    await api.post("/api/auth/signout");
    await refreshSession();
  }

  return (
    <div>
      <SectionHeading title="Menu" sub="Everything in your MediSave account." />

      {/* Profile summary */}
      <div className="card-soft flex items-center gap-4 p-4 sm:p-5">
        <MemberAvatar name={displayName} src={profileData?.profile?.avatarUrl} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold text-foreground">{displayName}</p>
          <p className="truncate text-sm text-muted-foreground">{fmtPhone(displayPhone) ?? user?.email}</p>
        </div>
        <Button variant="outline" onClick={() => navigate("/account/profile")} className="min-h-11 shrink-0 rounded-xl px-4 font-semibold">
          Edit profile
        </Button>
      </div>

      {/* Navigation rows */}
      <nav aria-label="Account menu" className="card-soft mt-4 divide-y divide-border/70">
        {MENU_ROWS.map((row) => {
          const disabled = !!row.soon;
          return (
            <button
              key={row.label}
              onClick={disabled ? undefined : row.onClick}
              aria-disabled={disabled || undefined}
              className={cn(
                "flex min-h-14 w-full items-center gap-3.5 p-4 text-left transition sm:px-5",
                disabled ? "cursor-not-allowed opacity-60" : "pressable hover:bg-secondary/50"
              )}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent">
                <row.icon className="h-4.5 w-4.5 text-primary" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{row.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{row.sub}</span>
              </span>
              {row.soon && (
                <span className="tone-neutral shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold">Soon</span>
              )}
              {!row.soon && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
            </button>
          );
        })}
      </nav>

      {/* Sign out */}
      <button
        onClick={async () => {
          await signOutNow();
          toast.success("Signed out");
          navigate("/");
        }}
        className="card-soft pressable mt-4 flex min-h-14 w-full items-center gap-3.5 p-4 text-left transition hover:bg-red-50/60 sm:px-5"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-red-50">
          <LogOut className="h-4.5 w-4.5 text-red-600" />
        </span>
        <span className="flex-1 text-sm font-semibold text-red-600">Sign out</span>
      </button>

      <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
        {BRAND.name} — {BRAND.tagline}. MediSave does not provide medical advice or emergency services.
      </p>
    </div>
  );
}
