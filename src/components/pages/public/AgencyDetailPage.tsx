"use client";

import * as React from "react";
import {
  Phone, Share2, Heart, MapPin, Navigation, CalendarDays, Clock, Check, X, FileText,
  Globe, Mail, Building2, Search, BadgePercent, Layers, ChevronRight, Info, BadgeCheck, ShieldCheck, ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { navigate, useHashRoute } from "@/lib/client/router";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { agencyHeroFor, localityDistance } from "@/lib/imagery";
import {
  VerifiedBadge, RatingStars, DiscountBadge, PayLabels, AddressLine, HoursPill,
  EmptyState, ErrorState, CardSkeleton,
} from "@/components/shared/bits";
import {
  AgencyCard, useSaved,
  type AgencyCardData, type OfferCardData,
} from "@/components/shared/cards";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { JsonLd, useDocTitle, isOpenNow, todayHoursLabel, hoursSummary, shareOrCopy, telDigits } from "./helpers";

// ─── AgencyDetailPage — storyboard S10 provider details ──────────────────────

interface DetailOffer extends OfferCardData {
  description?: string | null;
  dailyCap?: number | null;
  combinable?: boolean;
  inclusions?: string[];
  exclusions?: string[];
  terms?: string[];
  blackoutDates?: string[];
}

interface DetailData {
  agency: AgencyCardData & {
    addressLine1?: string;
    addressLine2?: string | null;
    landmark?: string | null;
    pincode?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    website?: string | null;
    legalName?: string | null;
    gstin?: string | null;
    hours?: unknown;
    viewCount?: number;
    billDiscountPct?: number | null;
  };
  offers: DetailOffer[];
  services: Array<{ id: string; name: string; description: string | null; priceFrom: number; durationMin: number | null }>;
  reviews: Array<{ id: string; rating: number; title: string | null; comment: string | null; createdAt: string; customerName: string }>;
  similar: AgencyCardData[];
}

const GENERIC_TERMS = [
  "The voucher must be presented and verified at the agency counter before the discount is applied.",
  "Discounted prices are as listed at the time of booking; the agency may update prices and offer terms from time to time.",
  "Cancellations and refunds follow MediSave's cancellation policy and the specific offer's terms.",
  "Offers cannot be exchanged for cash or credit.",
  "MediSave is a discovery and booking platform — all medical services are provided solely by the agency.",
];

function expiryText(expiresAt: string | Date, isLimitedTime?: boolean): { label: string; soon: boolean } {
  const d = new Date(expiresAt);
  const days = Math.ceil((d.getTime() - Date.now()) / 86400000);
  if (isLimitedTime || days <= 7) return { label: "Limited-time offer", soon: true };
  return { label: `Valid till ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`, soon: false };
}

/** First sentence of the about text — the storyboard "credentials" line */
function credentialsLine(about: string | null | undefined, fallback: string): string {
  if (!about) return fallback;
  const m = about.match(/^(.+?[.!?])(\s|$)/);
  const line = (m ? m[1] : about).trim();
  return line.length > 130 ? `${line.slice(0, 128).trimEnd()}…` : line;
}

type DetailTab = "offers" | "about" | "services" | "reviews";

export default function AgencyDetailPage({ slug }: { slug: string }) {
  const route = useHashRoute();
  const [data, setData] = React.useState<DetailData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [notFound, setNotFound] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [retryKey, setRetryKey] = React.useState(0);
  const [tab, setTab] = React.useState<DetailTab>("offers");
  const [detailOffer, setDetailOffer] = React.useState<DetailOffer | null>(null);

  const { savedIds, toggle } = useSaved();

  const load = React.useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    setError(false);
    try {
      const res = await api.get<DetailData>(`/api/public/agencies/${encodeURIComponent(slug)}`);
      setData(res);
    } catch (e) {
      if (e instanceof Error && "status" in e && (e as { status?: number }).status === 404) setNotFound(true);
      else setError(true);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  React.useEffect(() => {
    load();
    setTab("offers");
    setDetailOffer(null);
  }, [load, retryKey]);

  const agency = data?.agency;

  useDocTitle(agency ? `${agency.name} — offers, services & booking | MediSave` : "Agency | MediSave");

  // Deep link: /agency/{slug}?offer={id} opens that offer's detail dialog
  const offerParam = route.query.get("offer");
  React.useEffect(() => {
    if (!data || !offerParam) return;
    const found = data.offers.find((o) => o.id === offerParam);
    if (found) setDetailOffer(found);
  }, [data, offerParam]);

  if (loading) return <AgencySkeleton />;

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <EmptyState
          icon={Search}
          title="Agency not found"
          body="This partner may no longer be listed on MediSave. Explore other verified partners near you."
          action={<Button className="rounded-full" onClick={() => navigate("/search")}>Back to search</Button>}
        />
      </div>
    );
  }

  if (error || !data || !agency) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <ErrorState
          title="Couldn't load this agency"
          body="Please check your connection and try again."
          onRetry={() => setRetryKey((k) => k + 1)}
        />
      </div>
    );
  }

  const open = isOpenNow(agency.hours);
  const todayLabel = todayHoursLabel(agency.hours);
  const weekSummary = hoursSummary(agency.hours);
  const waNumber = telDigits(agency.whatsapp || agency.phone);
  const mapsQuery = encodeURIComponent(
    [agency.name, agency.addressLine1, agency.addressLine2, agency.landmark, agency.locality?.name, agency.city?.name, agency.pincode]
      .filter(Boolean)
      .join(", ")
  );

  const bestOffer = data.offers.reduce<DetailOffer | null>(
    (best, o) => (!best || o.discountPct > best.discountPct ? o : best),
    null
  );
  const cheapest = data.offers.reduce<DetailOffer | null>(
    (low, o) => (!low || o.discountedPrice < low.discountedPrice ? o : low),
    null
  );

  const shareAgency = async () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/#/agency/${agency.slug}` : "";
    const result = await shareOrCopy(agency.name, url);
    if (result === "copied") toast.success("Link copied to clipboard");
    else if (result === "failed") toast.error("Couldn't share — please copy the URL manually");
  };

  // Structured data: LocalBusiness + Offers
  const ld = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: agency.name,
    description: agency.about ?? undefined,
    telephone: agency.phone ?? undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: [agency.addressLine1, agency.addressLine2].filter(Boolean).join(", ") || undefined,
      addressLocality: agency.locality?.name ?? agency.city?.name,
      addressRegion: agency.city?.name,
      postalCode: agency.pincode ?? undefined,
      addressCountry: "IN",
    },
    aggregateRating:
      agency.ratingCount > 0
        ? { "@type": "AggregateRating", ratingValue: agency.ratingAvg, reviewCount: agency.ratingCount }
        : undefined,
    makesOffer: data.offers.map((o) => ({
      "@type": "Offer",
      name: o.title,
      price: (o.discountedPrice / 100).toFixed(2),
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      url: typeof window !== "undefined" ? `${window.location.origin}/#/agency/${agency.slug}?offer=${o.id}` : undefined,
    })),
  };

  const tabs: Array<{ key: DetailTab; label: string }> = [
    { key: "offers", label: `Offers${data.offers.length > 0 ? ` (${data.offers.length})` : ""}` },
    { key: "about", label: "About" },
    { key: "services", label: "Services" },
    { key: "reviews", label: "Reviews" },
  ];

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[480px] bg-white pb-32">
      <JsonLd data={ld} />

      {/* ── Photo hero (S10): full-bleed cover, forest scrim, back + heart ───── */}
      <section aria-label={`${agency.name} cover`} className="relative h-72 overflow-hidden">
        <img
          src={agencyHeroFor(agency.slug, agency.category?.icon)}
          alt={`${agency.name} — ${agency.category?.name ?? "healthcare"} facility`}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-[#062a1c]/70" />
        <button
          onClick={() => navigate("/search")}
          aria-label="Back to search"
          className="pressable absolute left-4 top-[max(1rem,env(safe-area-inset-top))] grid h-10 w-10 place-items-center rounded-full bg-white/95 text-ink shadow-md backdrop-blur"
        >
          <ChevronRight className="h-4.5 w-4.5 rotate-180" aria-hidden />
        </button>
        <button
          onClick={() => toggle("AGENCY", agency.id)}
          aria-label={savedIds.has(agency.id) ? "Remove from favourites" : "Save to favourites"}
          aria-pressed={savedIds.has(agency.id)}
          className="pressable absolute right-4 top-[max(1rem,env(safe-area-inset-top))] grid h-10 w-10 place-items-center rounded-full bg-white/95 shadow-md backdrop-blur"
        >
          <Heart className={cn("h-4.5 w-4.5", savedIds.has(agency.id) ? "fill-red-500 text-red-500" : "text-ink")} aria-hidden />
        </button>
      </section>

      {/* ── White sheet (rounded-t-3xl overlapping the hero) ─────────────────── */}
      <section aria-label={`${agency.name} overview`} className="relative -mt-6 rounded-t-3xl bg-white px-5 pb-5 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="min-w-0 text-2xl font-bold tracking-tight text-ink">{agency.name}</h1>
          {agency.verified && <VerifiedBadge verified />}
        </div>
        <p className="mt-1 line-clamp-2 text-[0.8125rem] leading-relaxed text-muted-foreground">
          {credentialsLine(agency.about, agency.category?.name ?? "Verified healthcare partner")}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          <RatingStars value={agency.ratingAvg} count={agency.ratingCount} size="md" />
          {open !== undefined && <HoursPill open={open} />}
          {todayLabel && <span className="text-xs text-muted-foreground">{todayLabel}</span>}
        </div>

        {/* Stat row — Verified Partner · locality · distance (S10) */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-secondary/80 px-2 py-3 text-center">
            <ShieldCheck className="mx-auto h-4 w-4 text-primary" aria-hidden />
            <p className="mt-1 text-xs font-semibold text-foreground">{agency.verified ? "Verified" : "Listed"}</p>
            <p className="text-[0.625rem] text-muted-foreground">Partner</p>
          </div>
          <div className="rounded-2xl bg-secondary/80 px-2 py-3 text-center">
            <MapPin className="mx-auto h-4 w-4 text-primary" aria-hidden />
            <p className="mt-1 line-clamp-1 text-xs font-semibold text-foreground">{agency.locality?.name ?? agency.city?.name ?? "—"}</p>
            <p className="text-[0.625rem] text-muted-foreground">{agency.city?.name ?? "Locality"}</p>
          </div>
          <div className="rounded-2xl bg-secondary/80 px-2 py-3 text-center">
            <Navigation className="mx-auto h-4 w-4 text-primary" aria-hidden />
            <p className="mt-1 text-xs font-semibold text-foreground">{localityDistance(agency.locality?.name ?? "")} km</p>
            <p className="text-[0.625rem] text-muted-foreground">Away</p>
          </div>
        </div>

        {/* Actions + address */}
        <div className="mt-4 flex flex-wrap gap-2">
          {agency.phone && (
            <Button asChild variant="outline" className="min-h-10 flex-1 rounded-full bg-white text-xs">
              <a href={`tel:${telDigits(agency.phone)}`} className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-primary" aria-hidden /> Call
              </a>
            </Button>
          )}
          {waNumber && (
            <Button asChild variant="outline" className="min-h-10 flex-1 rounded-full bg-white text-xs">
              <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-primary" aria-hidden /> WhatsApp
              </a>
            </Button>
          )}
          <Button variant="outline" className="min-h-10 flex-1 gap-1.5 rounded-full bg-white text-xs" onClick={shareAgency}>
            <Share2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /> Share
          </Button>
        </div>
        <div className="mt-3">
          <AddressLine
            addressLine1={[agency.addressLine1, agency.addressLine2].filter(Boolean).join(", ")}
            landmark={agency.landmark}
            city={agency.city?.name}
            locality={agency.locality?.name}
            pincode={agency.pincode}
          />
        </div>
        {weekSummary && (
          <p className="mt-2 text-[0.6875rem] leading-relaxed text-muted-foreground">
            <Clock className="mr-1 inline h-3 w-3" aria-hidden /> {weekSummary}
          </p>
        )}
      </section>

      {/* ── Location card (pastel map + directions) ──────────────────────────── */}
      <section aria-label="Location" className="px-4 pt-2">
        <div className="relative overflow-hidden rounded-2xl border border-border">
          <img src="/images/map-city.png" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
          <div className="relative flex flex-col items-start gap-3 bg-white/85 p-4 backdrop-blur-[2px] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white shadow-sm">
                <MapPin className="h-5 w-5 text-primary" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {[agency.locality?.name, agency.city?.name].filter(Boolean).join(", ")}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Approx. {localityDistance(agency.locality?.name ?? "")} km from the city centre.
                </p>
              </div>
            </div>
            <Button asChild variant="outline" className="min-h-10 shrink-0 rounded-full bg-white">
              <a href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm">
                <Navigation className="h-4 w-4 text-primary" aria-hidden /> Directions
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* ── Walk-in bill discount (premium entry card — only when enabled) ──── */}
      {agency.billDiscountPct ? (
        <section aria-label="Walk-in bill discount" className="px-4 pt-4">
          <div className="glass-card rounded-3xl p-5">
            <div className="flex items-start gap-3.5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-success-soft">
                <BadgePercent className="h-5 w-5 text-success" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold tracking-tight text-foreground">Walk-in Bill Discount</h2>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
                  Flat {agency.billDiscountPct}% off on your total bill amount at {agency.name} — the same
                  predetermined discount on every visit.
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success">
                Applicable on bill amount
              </span>
              <Button
                onClick={() => navigate(`/checkout/bill/${agency.slug}`)}
                className="ml-auto min-h-11 gap-1.5 rounded-full px-5 text-sm font-semibold"
              >
                Enter bill amount <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Tabs — green underline active state (S10) ────────────────────────── */}
      <section aria-label="Agency details" className="pt-4">
        <div role="tablist" aria-label="Agency sections" className="no-scrollbar flex overflow-x-auto border-b border-border px-5">
          {tabs.map((t) => {
            const selected = tab === t.key;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(t.key)}
                className={cn(
                  "relative min-h-11 shrink-0 px-3.5 text-[0.8125rem] font-semibold transition",
                  selected ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t.label}
                {selected && <span aria-hidden className="absolute inset-x-2.5 -bottom-px h-0.5 rounded-full bg-primary" />}
              </button>
            );
          })}
        </div>

        <div className="px-4 pt-4">
          {/* ── Offers tab ─────────────────────────────────────────────────── */}
          {tab === "offers" && (
            <div role="tabpanel" aria-label="Offers">
              {data.offers.length === 0 ? (
                <EmptyState
                  icon={BadgePercent}
                  title="No live offers right now"
                  body="This partner hasn't published any active offers. Check back soon or call them directly."
                />
              ) : (
                <div className="space-y-3">
                  {data.offers.map((offer) => (
                    <OfferRow
                      key={offer.id}
                      offer={offer}
                      onView={() => setDetailOffer(offer)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── About tab (includes booking terms) ─────────────────────────── */}
          {tab === "about" && (
            <div role="tabpanel" aria-label="About" className="space-y-3">
              <div className="card-soft space-y-4 p-5">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">About</h3>
                  <p className="mt-2 text-sm leading-relaxed text-foreground">
                    {agency.about ?? "This partner hasn't added a description yet."}
                  </p>
                </div>
                <Separator />
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Contact &amp; registration</h3>
                  <ul className="mt-2 space-y-2.5 text-sm">
                    {agency.phone && (
                      <li className="flex items-center gap-2.5">
                        <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        <a href={`tel:${telDigits(agency.phone)}`} className="text-foreground hover:text-primary hover:underline">{agency.phone}</a>
                      </li>
                    )}
                    {agency.email && (
                      <li className="flex items-center gap-2.5">
                        <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        <a href={`mailto:${agency.email}`} className="break-all text-foreground hover:text-primary hover:underline">{agency.email}</a>
                      </li>
                    )}
                    {agency.website && (
                      <li className="flex items-center gap-2.5">
                        <Globe className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        <a href={agency.website} target="_blank" rel="noreferrer" className="break-all text-foreground hover:text-primary hover:underline">
                          {agency.website.replace(/^https?:\/\//, "")}
                        </a>
                      </li>
                    )}
                    {agency.legalName && (
                      <li className="flex items-center gap-2.5">
                        <Building2 className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        <span className="text-muted-foreground">Registered as <span className="font-medium text-foreground">{agency.legalName}</span></span>
                      </li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="card-soft p-5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Booking &amp; offer terms</h3>
                <ul className="mt-3 space-y-2.5">
                  {Array.from(new Set([...data.offers.flatMap((o) => o.terms ?? []), ...GENERIC_TERMS])).map((t, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden />
                      {t}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex items-start gap-2 rounded-xl bg-secondary/70 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>
                    Read our full{" "}
                    <button onClick={() => navigate("/legal/terms")} className="font-semibold text-primary hover:underline">Terms of Use</button>
                    {" "}and{" "}
                    <button onClick={() => navigate("/legal/disclaimer")} className="font-semibold text-primary hover:underline">medical disclaimer</button>.
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* ── Services tab ───────────────────────────────────────────────── */}
          {tab === "services" && (
            <div role="tabpanel" aria-label="Services">
              {data.services.length === 0 ? (
                <EmptyState
                  icon={Layers}
                  title="No services listed"
                  body="This partner hasn't added a service list yet — see the Offers tab for discounted packages."
                />
              ) : (
                <div className="card-soft divide-y divide-border/70 overflow-hidden">
                  {data.services.map((s) => (
                    <div key={s.id} className="flex items-start justify-between gap-4 p-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{s.name}</p>
                        {s.description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.description}</p>}
                        {s.durationMin ? (
                          <span className="mt-2 inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            <Clock className="h-3 w-3" aria-hidden /> {s.durationMin} min
                          </span>
                        ) : null}
                      </div>
                      {agency.billDiscountPct ? (
                        <span className="shrink-0 text-right text-sm font-bold text-success">
                          {agency.billDiscountPct}% off
                          <span className="block text-right text-xs font-normal text-muted-foreground">with MediSave</span>
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Reviews tab ────────────────────────────────────────────────── */}
          {tab === "reviews" && (
            <div role="tabpanel" aria-label="Reviews" className="space-y-3">
              {data.reviews.length === 0 ? (
                <EmptyState
                  icon={BadgeCheck}
                  title="No reviews yet"
                  body="Reviews on MediSave come only from customers with a redeemed booking at this agency."
                />
              ) : (
                <>
                  <div className="card-soft flex items-center gap-5 p-5">
                    <div className="text-center">
                      <p className="text-4xl font-bold text-ink">{agency.ratingAvg > 0 ? agency.ratingAvg.toFixed(1) : "—"}</p>
                      <RatingStars value={agency.ratingAvg} />
                    </div>
                    <Separator orientation="vertical" className="hidden h-12 sm:block" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">{agency.ratingCount} verified review{agency.ratingCount === 1 ? "" : "s"}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">Only customers with a redeemed booking can review.</p>
                    </div>
                  </div>
                  {data.reviews.map((r) => (
                    <article key={r.id} className="card-soft p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground">{r.customerName}</p>
                        <time className="text-xs text-muted-foreground" dateTime={r.createdAt}>
                          {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </time>
                      </div>
                      <div className="mt-1.5" aria-label={`Rated ${r.rating} out of 5`}>
                        <Stars value={r.rating} />
                      </div>
                      {r.title && <p className="mt-2 text-sm font-medium text-foreground">{r.title}</p>}
                      {r.comment && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.comment}</p>}
                    </article>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ── Similar partners ────────────────────────────────────────────────── */}
      {data.similar.length > 0 && (
        <section aria-label="Similar partners" className="px-4 pt-8">
          <h2 className="text-lg font-bold tracking-tight text-ink">Similar partners</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            More verified {agency.category?.name?.toLowerCase() ?? "healthcare"} options to compare
          </p>
          <div className="mt-3 space-y-3">
            {data.similar.slice(0, 4).map((a) => (
              <AgencyCard key={a.id} agency={a} onSaveToggle={toggle} saved={savedIds.has(a.id)} />
            ))}
          </div>
        </section>
      )}

      {/* ── Offer detail dialog ──────────────────────────────────────────────── */}
      <Dialog open={detailOffer !== null} onOpenChange={(o) => !o && setDetailOffer(null)}>
        <DialogContent className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          {detailOffer && (
            <>
              <DialogHeader className="border-b border-border px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <DialogTitle className="text-left text-base leading-snug">{detailOffer.title}</DialogTitle>
                    <DialogDescription className="mt-1 text-left text-xs text-muted-foreground">
                      at {agency.name}
                    </DialogDescription>
                  </div>
                  <DiscountBadge pct={detailOffer.discountPct} />
                </div>
              </DialogHeader>

              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 scrollbar-thin">
                {detailOffer.description && (
                  <p className="text-sm leading-relaxed text-muted-foreground">{detailOffer.description}</p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <DiscountBadge pct={detailOffer.discountPct} />
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                    <BadgePercent className="h-3.5 w-3.5" /> Applicable on bill amount
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium", expiryText(detailOffer.expiresAt, detailOffer.isLimitedTime).soon ? "bg-amber-50 text-amber-700" : "bg-secondary text-muted-foreground")}>
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                    {expiryText(detailOffer.expiresAt, detailOffer.isLimitedTime).label}
                  </span>
                  {detailOffer.dailyCap ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1">
                      Max {detailOffer.dailyCap} redemptions/day
                    </span>
                  ) : null}
                  {detailOffer.combinable ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 font-medium text-primary">
                      Combinable with other offers
                    </span>
                  ) : null}
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Payment options</p>
                  <PayLabels payRoute={detailOffer.payRoute} className="mt-2" />
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Pay online securely through MediSave, or reserve now and pay the agency directly when you visit.
                  </p>
                </div>

                {(detailOffer.inclusions?.length ?? 0) > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">What's included</p>
                    <ul className="mt-2 space-y-1.5">
                      {detailOffer.inclusions!.map((inc, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {inc}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {(detailOffer.exclusions?.length ?? 0) > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Not included</p>
                    <ul className="mt-2 space-y-1.5">
                      {detailOffer.exclusions!.map((exc, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <X className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden /> {exc}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {(detailOffer.terms?.length ?? 0) > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Terms</p>
                    <ul className="mt-2 space-y-1.5">
                      {detailOffer.terms!.map((t, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                          <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {(detailOffer.blackoutDates?.length ?? 0) > 0 && (
                  <p className="rounded-xl bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                    <strong>Blackout dates:</strong> {detailOffer.blackoutDates!.join(", ")}
                  </p>
                )}
              </div>

              <div className="border-t border-border bg-white px-5 py-3.5">
                <Button
                  size="lg"
                  className="min-h-12 w-full rounded-full text-base"
                  onClick={() => navigate(`/checkout/${detailOffer.id}`)}
                >
                  Book now <ChevronRight className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Sticky bottom Book CTA (S10) — floats above the tab bar with a gap ── */}
      {cheapest && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30">
          <div className="border-t border-border bg-white/95 backdrop-blur">
            <div className="mx-auto flex w-full max-w-[480px] items-center justify-between gap-3 px-4 py-2.5">
              <Button
                className="min-h-11 flex-1 rounded-full text-sm font-semibold"
                onClick={() => navigate(`/checkout/${cheapest.id}`)}
              >
                Book Offer Now
              </Button>
              <div className="flex shrink-0 flex-col items-end">
                <p className="text-sm font-bold text-ink">Flat {bestOffer?.discountPct ?? cheapest.discountPct}% off</p>
                {bestOffer && bestOffer.discountPct > 0 && (
                  <span className="text-[0.625rem] font-medium text-muted-foreground">on your bill amount</span>
                )}
              </div>
            </div>
          </div>
          {/* Small transparent gap — page content stays visible between bar and tab bar */}
          <div aria-hidden className="h-1.5" />
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden className={cn("h-3.5 w-3.5", i < value ? "fill-current text-rating" : "fill-muted text-muted-foreground/20")}>
          <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z" />
        </svg>
      ))}
    </span>
  );
}

function OfferRow({ offer, onView }: { offer: DetailOffer; onView: () => void }) {
  const expiry = expiryText(offer.expiresAt, offer.isLimitedTime);
  return (
    <article className="card-soft p-4 transition hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold leading-snug text-ink sm:text-base">{offer.title}</h3>
        <DiscountBadge pct={offer.discountPct} />
      </div>
      {offer.description && (
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">{offer.description}</p>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <BadgePercent className="h-3.5 w-3.5 text-success" /> Flat {offer.discountPct}% off — applicable on your bill amount at checkout
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <PayLabels payRoute={offer.payRoute} />
        <span className={cn("inline-flex items-center gap-1 text-xs font-medium", expiry.soon ? "text-amber-600" : "text-muted-foreground")}>
          <CalendarDays className="h-3 w-3" aria-hidden /> {expiry.label}
        </span>
        {offer.dailyCap ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-1.5 py-0.5 text-xs text-muted-foreground">
            Max {offer.dailyCap} redemptions/day
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex gap-2.5">
        <Button variant="outline" className="min-h-11 flex-1 rounded-full bg-white text-sm" onClick={onView}>
          View details
        </Button>
        <Button className="min-h-11 flex-1 rounded-full text-sm" onClick={() => navigate(`/checkout/${offer.id}`)}>
          Book now
        </Button>
      </div>
    </article>
  );
}

function AgencySkeleton() {
  return (
    <div className="mx-auto w-full max-w-[480px]">
      <Skeleton className="h-72 w-full rounded-none" />
      <div className="relative -mt-6 rounded-t-3xl bg-white px-5 pt-5">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-1/2" />
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      </div>
      <div className="mt-6 space-y-4 px-4">
        {Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}
      </div>
    </div>
  );
}
