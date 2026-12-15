"use client";

import * as React from "react";
import { Heart, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import { api } from "@/lib/client/api";
import { navigate } from "@/lib/client/router";
import { useApp } from "@/lib/client/store";
import { CategoryIcon, DiscountBadge, PayLabels, RatingStars } from "@/components/shared/bits";
import { coverFor, offerImageFor, localityDistance } from "@/lib/imagery";

// ─── Cards: agency card, offer card, save-to-favourites hook ─────────────────

export function useSaved() {
  const { user } = useApp();
  const [savedIds, setSavedIds] = React.useState<Set<string>>(new Set());

  const load = React.useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.get<{ agencies: Array<{ agency: { id: string } }>; offers: Array<{ offer: { id: string } }> }>("/api/saved");
      setSavedIds(new Set([...data.agencies.map((a) => a.agency.id), ...data.offers.map((o) => o.offer.id)]));
    } catch {
      /* ignore */
    }
  }, [user]);

  React.useEffect(() => {
    load();
  }, [load]);

  const toggle = React.useCallback(
    async (type: "AGENCY" | "OFFER", id: string) => {
      if (!user) {
        toast.error("Please sign in to save favourites");
        navigate("/signin");
        return;
      }
      try {
        const res = await api.post<{ saved: boolean }>("/api/saved", { type, ...(type === "AGENCY" ? { agencyId: id } : { offerId: id }) });
        setSavedIds((prev) => {
          const next = new Set(prev);
          if (res.saved) next.add(id);
          else next.delete(id);
          return next;
        });
        toast.success(res.saved ? "Saved to favourites" : "Removed from favourites");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not save");
      }
    },
    [user]
  );

  return { savedIds, toggle };
}

export function SaveButton({ type, id, saved, className }: { type: "AGENCY" | "OFFER"; id: string; saved: boolean; className?: string }) {
  return (
    <button
      type="button"
      aria-label={saved ? "Remove from favourites" : "Save to favourites"}
      aria-pressed={saved}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      data-save="1"
      className={cn(
        "grid h-11 w-11 place-items-center rounded-full bg-white/95 shadow-md backdrop-blur transition hover:bg-white motion-safe:active:scale-90",
        className
      )}
      data-type={type}
      data-id={id}
    >
      <Heart className={cn("h-4.5 w-4.5 transition-colors", saved ? "fill-red-500 text-red-500" : "text-gray-400")} />
    </button>
  );
}

/** Wire click handlers of SaveButton rendered inside cards */
export function useSaveHandler(toggle: (type: "AGENCY" | "OFFER", id: string) => void) {
  return (e: React.MouseEvent, container: HTMLElement) => {
    const btn = (e.target as HTMLElement).closest("[data-save]");
    if (btn instanceof HTMLElement && container.contains(btn)) {
      e.stopPropagation();
      toggle(btn.dataset.type as "AGENCY" | "OFFER", btn.dataset.id!);
    }
  };
}

const COVER_THEMES: Record<string, string> = {
  teal: "from-emerald-100 via-emerald-50 to-white",
  blue: "from-teal-100 via-teal-50 to-white",
  sky: "from-green-100 via-emerald-50 to-white",
  cyan: "from-emerald-100 via-teal-50 to-white",
  emerald: "from-emerald-200 via-emerald-50 to-white",
  violet: "from-teal-100 via-emerald-50 to-white",
  amber: "from-lime-100 via-emerald-50 to-white",
  rose: "from-emerald-100 via-green-50 to-white",
  indigo: "from-teal-200 via-emerald-50 to-white",
};

export function AgencyCover({ theme, icon, logoText, className, tall }: { theme: string; icon?: string; logoText?: string | null; className?: string; tall?: boolean }) {
  const img = coverFor(icon);
  return (
    <div className={cn("relative overflow-hidden rounded-xl bg-gradient-to-br", COVER_THEMES[theme] ?? COVER_THEMES.teal, tall ? "h-40" : "h-28", className)}>
      <img src={img} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-emerald-950/35 via-transparent to-transparent" />
      <span className="absolute bottom-2 left-2 grid h-9 w-9 place-items-center rounded-xl bg-white/90 shadow-sm backdrop-blur">
        {icon ? (
          <CategoryIcon icon={icon} className="h-4.5 w-4.5 text-primary" />
        ) : (
          <span className="text-sm font-bold text-primary">{logoText ?? "MS"}</span>
        )}
      </span>
    </div>
  );
}

export interface OfferCardData {
  id: string;
  title: string;
  originalPrice: number;
  discountedPrice: number;
  discountPct: number;
  payRoute: string;
  expiresAt: string | Date;
  isLimitedTime?: boolean;
  agency?: {
    id: string;
    slug: string;
    name: string;
    verified: boolean;
    ratingAvg: number;
    ratingCount: number;
    coverTheme: string;
    logoText: string | null;
    locality?: { name: string } | null;
    city?: { name: string } | null;
    category?: { name: string; icon: string } | null;
  };
}

export function OfferCard({ offer, onSaveToggle, saved }: { offer: OfferCardData; onSaveToggle?: (type: "OFFER", id: string) => void; saved?: boolean }) {
  const href = `#/agency/${offer.agency?.slug ?? ""}?offer=${offer.id}`;
  const img = offerImageFor(offer.title, offer.agency?.category?.icon);
  const km = offer.agency?.locality?.name ? localityDistance(offer.agency.locality.name) : null;
  return (
    <div className="card-soft group relative flex h-full cursor-pointer items-stretch gap-3 p-3 transition-shadow hover:shadow-lg">
      {/* Stretched link: the whole card is one real anchor (a11y + SEO) */}
      <a href={href} aria-label={`View offer: ${offer.title}`} className="absolute inset-0 rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" />

      {/* Left: 72px imagery tile */}
      <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-secondary sm:h-20 sm:w-20">
        <img src={img} alt="" aria-hidden className="h-full w-full object-cover" loading="lazy" />
      </div>

      {/* Middle: identity + badges */}
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="line-clamp-2 pr-7 text-[0.9375rem] font-semibold leading-snug text-foreground">{offer.title}</p>
        {offer.agency && (
          <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
            {offer.agency.name}
            {offer.agency.category?.name ? ` · ${offer.agency.category.name}` : ""}
          </p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <RatingStars value={offer.agency?.ratingAvg ?? 0} count={offer.agency?.ratingCount} />
          {km !== null && <span className="text-xs text-muted-foreground">· {km} km</span>}
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1.5">
          <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[0.6875rem] font-semibold text-accent-foreground">
            Available Today
          </span>
          <span className="inline-flex items-center">
            <PayLabels payRoute={offer.payRoute} className="scale-[0.92] origin-left" />
          </span>
        </div>
      </div>

      {/* Right: discount (no prices — % only) + save heart */}
      <div className="flex shrink-0 flex-col items-end justify-between">
        {onSaveToggle && (
          <button
            aria-label="Save offer"
            aria-pressed={saved}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onSaveToggle("OFFER", offer.id);
            }}
            className="relative z-20 -mr-1 -mt-1 grid h-9 w-9 place-items-center rounded-full transition hover:bg-secondary motion-safe:active:scale-90"
          >
            <Heart className={cn("h-4 w-4 transition-colors", saved ? "fill-red-500 text-red-500" : "text-gray-300 hover:text-gray-400")} />
          </button>
        )}
        <DiscountBadge pct={offer.discountPct} className="!px-2.5 !py-1 !text-[0.8125rem]" />
      </div>
    </div>
  );
}

export interface AgencyCardData {
  id: string;
  slug: string;
  name: string;
  verified: boolean;
  ratingAvg: number;
  ratingCount: number;
  coverTheme: string;
  logoText: string | null;
  logoUrl?: string | null; // display picture uploaded by the agency
  about?: string | null;
  locality?: { name: string } | null;
  city?: { name: string } | null;
  category?: { name: string; icon: string } | null;
  payAtAgency?: boolean;
  topOffers?: OfferCardData[];
}

export function AgencyCard({ agency, onSaveToggle, saved }: { agency: AgencyCardData; onSaveToggle?: (type: "AGENCY", id: string) => void; saved?: boolean }) {
  const best = agency.topOffers?.[0];
  const km = agency.locality?.name ? localityDistance(agency.locality.name) : null;
  // Uploaded display picture wins; category cover stays the fallback
  const img = agency.logoUrl || coverFor(agency.category?.icon);
  return (
    <div className="card-soft group relative flex cursor-pointer items-stretch gap-3 p-3 transition-shadow hover:shadow-lg">
      {/* Stretched link: real anchor for keyboards and crawlers */}
      <a href={`#/agency/${agency.slug}`} aria-label={`View ${agency.name}`} className="absolute inset-0 rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" />

      <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-secondary sm:h-20 sm:w-20">
        <img src={img} alt="" aria-hidden className="h-full w-full object-cover" loading="lazy" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <p className="line-clamp-1 pr-7 text-[0.9375rem] font-semibold leading-snug text-foreground">{agency.name}</p>
        <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
          {agency.category?.name ?? "Healthcare partner"}
          {agency.locality?.name ? ` · ${agency.locality.name}` : agency.city?.name ? ` · ${agency.city.name}` : ""}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <RatingStars value={agency.ratingAvg} count={agency.ratingCount} />
          {km !== null && <span className="text-xs text-muted-foreground">· {km} km</span>}
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1.5">
          {agency.verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.6875rem] font-semibold text-accent-foreground">
              <BadgeCheck className="h-3 w-3" /> Verified
            </span>
          )}
          <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[0.6875rem] font-semibold text-accent-foreground">
            Available Today
          </span>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end justify-between">
        {onSaveToggle && (
          <button
            aria-label="Save agency"
            aria-pressed={saved}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onSaveToggle("AGENCY", agency.id);
            }}
            className="relative z-20 -mr-1 -mt-1 grid h-9 w-9 place-items-center rounded-full transition hover:bg-secondary motion-safe:active:scale-90"
          >
            <Heart className={cn("h-4 w-4 transition-colors", saved ? "fill-red-500 text-red-500" : "text-gray-300 hover:text-gray-400")} />
          </button>
        )}
        {best ? (
          <DiscountBadge pct={best.discountPct} className="!px-2 !py-0.5 !text-[0.75rem]" />
        ) : (
          <span className="text-xs text-muted-foreground">Soon</span>
        )}
      </div>
    </div>
  );
}

export function VoucherCard({
  code, reference, agencyName, offerTitle, customerName, amount, amountLabel, expiresAt, status, qrDataUrl, payNote,
}: {
  code: string;
  reference: string;
  agencyName: string;
  offerTitle: string;
  customerName: string;
  amount?: number;
  amountLabel?: string;
  expiresAt: string | Date;
  status: string;
  qrDataUrl?: string | null;
  payNote?: string | null;
}) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white">
      {/* Premium member-card header (storyboard 17) */}
      <div className="brand-gradient-sheen relative overflow-hidden px-5 py-4 text-white">
        <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -right-2 top-6 h-20 w-20 rounded-full bg-white/10" />
        <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider opacity-80">MediSave voucher</p>
        <p className="mt-0.5 text-lg font-bold">{offerTitle}</p>
        <p className="text-sm opacity-90">{agencyName}</p>
      </div>
      <div className="relative p-5">
        <span className="absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-secondary" />
        <span className="absolute -right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-secondary" />
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div className="flex-1 space-y-3">
            <div>
              <p className="text-xs text-muted-foreground">Voucher code</p>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(code).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  });
                }}
                className="mt-0.5 flex items-center gap-2 rounded-lg bg-secondary px-3 py-2 font-mono text-lg font-bold tracking-wider text-foreground transition hover:bg-accent"
              >
                {code}
                <span className="text-xs font-sans font-medium text-muted-foreground">{copied ? "Copied!" : "Tap to copy"}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Booking ref</p>
                <p className="font-semibold">{reference}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Customer</p>
                <p className="font-semibold">{customerName}</p>
              </div>
              {amount !== undefined && (
                <div>
                  <p className="text-xs text-muted-foreground">{amountLabel ?? "Amount"}</p>
                  <p className="font-semibold">{formatINR(amount)}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground">Valid until</p>
                <p className="font-semibold">{new Date(expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1">
            {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR code for voucher ${code}`} className="h-32 w-32 rounded-xl border border-border bg-white p-1" />
            ) : (
              <div className="grid h-32 w-32 place-items-center rounded-xl bg-secondary text-xs text-muted-foreground">QR loading…</div>
            )}
            <p className="text-xs text-muted-foreground">Scan at the counter</p>
          </div>
        </div>
        {payNote && (
          <p className="mt-4 rounded-xl bg-blue-50 px-3 py-2 text-xs leading-relaxed text-blue-800">{payNote}</p>
        )}
        <p className="mt-3 text-center text-xs text-muted-foreground">Status: {status}</p>
      </div>
    </div>
  );
}
