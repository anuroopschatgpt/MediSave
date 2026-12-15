"use client";

import * as React from "react";
import { Search, MapPin, ArrowRight, Info, BadgeCheck, Star, LayoutGrid, CircleUserRound, ChevronRight } from "lucide-react";
import { useApp } from "@/lib/client/store";
import { navigate } from "@/lib/client/router";
import { api } from "@/lib/client/api";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  CategoryIcon, TrustItem, EmptyState, ErrorState, CardSkeleton,
} from "@/components/shared/bits";
import { OfferCard, AgencyCard, useSaved, type OfferCardData, type AgencyCardData } from "@/components/shared/cards";
import { BrandLogo } from "@/components/brand";
import { portraitFor } from "@/lib/imagery";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { JsonLd, useDocTitle } from "./helpers";

// ─── HomePage — storyboard S7 app home ───────────────────────────────────────

interface SearchResponse {
  agencies: AgencyCardData[];
  offers: OfferCardData[];
  counts: { agencies: number; offers: number };
}

interface HeroContent {
  badge: string;
  headline: string;
  sub: string;
  searchPlaceholder: string;
  cta: string;
}

export default function HomePage() {
  const { ready, boot, user, refreshBoot } = useApp();
  const { savedIds, toggle } = useSaved();

  const [trending, setTrending] = React.useState<SearchResponse | null>(null);
  const [trendingLoading, setTrendingLoading] = React.useState(true);
  const [trendingError, setTrendingError] = React.useState(false);
  const [retryKey, setRetryKey] = React.useState(0);

  useDocTitle(`${BRAND.name} — ${BRAND.tagline}`);

  const loadTrending = React.useCallback(async () => {
    setTrendingLoading(true);
    setTrendingError(false);
    try {
      const params = new URLSearchParams({ limit: "8" });
      const data = await api.get<SearchResponse>(`/api/public/search?${params.toString()}`);
      setTrending(data);
    } catch {
      setTrendingError(true);
    } finally {
      setTrendingLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadTrending();
  }, [loadTrending, retryKey]);

  const content = boot?.content ?? {};
  const hero = (content.hero ?? {}) as Partial<HeroContent>;
  const steps = Array.isArray((content.how_it_works as { steps?: unknown[] } | undefined)?.steps)
    ? (content.how_it_works as { steps: Array<{ n: number; title: string; body: string }> }).steps
    : [];
  const trustItems = Array.isArray((content.trust_strip as { items?: unknown[] } | undefined)?.items)
    ? (content.trust_strip as { items: Array<{ icon: string; title: string; body: string }> }).items
    : [];
  const partnerBanner = (content.partner_banner ?? {}) as { headline?: string; sub?: string; cta?: string };
  const categories = boot?.categories ?? [];

  const retryBoot = () => {
    refreshBoot().catch(() => toast.error("Could not load content. Check your connection."));
  };

  // ── Boot not ready → full-page skeleton ────────────────────────────────────
  if (!ready || !boot) {
    if (ready && !boot) {
      return (
        <div className="mx-auto w-full max-w-[480px] px-4 py-20">
          <ErrorState
            title="We couldn't load MediSave"
            body="This may be a temporary network issue. Please try again."
            onRetry={retryBoot}
          />
        </div>
      );
    }
    return (
      <div className="mx-auto w-full max-w-[480px] space-y-6 px-4 py-10">
        <Skeleton className="h-12 w-full max-w-xl" />
        <Skeleton className="h-12 w-full rounded-full" />
        <div className="grid grid-cols-4 gap-2.5 pt-4">
          {Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
        <CardSkeleton />
      </div>
    );
  }

  const faqLd: Record<string, unknown> | null =
    boot.faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: boot.faqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }
      : null;

  const gridCategories = categories.slice(0, 8);

  // Time-of-day greeting (client-only — user resolves after boot, no SSR risk)
  const hour = new Date().getHours();
  const daypart = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const firstName = user?.name.split(" ")[0] ?? "";

  return (
    <div className="mx-auto w-full max-w-[480px] bg-white pb-6">
      <JsonLd data={faqLd} />

      {/* ── App header: logo row + city/bell row (storyboard S7) ─────────────── */}
      <header className="px-4 pb-1 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <button onClick={() => navigate("/")} aria-label="Go to home" className="pressable-sm rounded-xl">
            <BrandLogo size="sm" />
          </button>
        </div>
        <div className="mt-2.5 flex items-center gap-1.5">
          <MapPin className="h-4 w-4 text-primary" aria-hidden />
          <span className="text-[0.9375rem] font-bold text-foreground">{BRAND.serviceCity}</span>
          <span className="ml-auto">
            <button
              onClick={() => navigate(user ? "/account/menu" : "/signin")}
              aria-label={user ? "Your profile" : "Sign in"}
              className="relative grid h-10 w-10 place-items-center rounded-full transition hover:bg-secondary active:scale-95"
            >
              <CircleUserRound className="h-5.5 w-5.5 text-ink" aria-hidden />
            </button>
          </span>
        </div>
      </header>

      {/* ── Join banner — Healthy People, Brighter Tomorrows (top placement) ── */}
      <section aria-label="Join MediSave" className="px-4 pt-7">
        <div className="relative min-h-[280px] overflow-hidden rounded-3xl sm:min-h-[320px]">
          <img
            src="/images/banner-family-hospital.png"
            alt="An Indian family walking together outside a modern hospital"
            className="absolute inset-0 h-full w-full object-cover object-center"
            loading="lazy"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#06301f]/90 via-[#06301f]/55 to-transparent" />
          <div className="relative flex min-h-[280px] flex-col items-start justify-center gap-3 p-6 pr-8 sm:min-h-[320px] sm:p-10">
            <h2 className="text-2xl font-bold leading-tight text-white sm:text-3xl">
              Healthy People,<br />Brighter Tomorrows
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-emerald-50/90">
              Join thousands of {BRAND.serviceCity} families saving on verified healthcare — consultations,
              checkups, dental, eye care and more.
            </p>
            <button
              onClick={() => navigate(user ? "/account/bookings" : "/signup?role=customer")}
              className="pressable mt-1 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-white px-6 py-3 text-sm font-semibold text-emerald-800 shadow-lg transition hover:bg-emerald-50"
            >
              Join {BRAND.name} <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </section>

      {/* ── Search pill → /search ─────────────────────────────────────────────── */}
      {/* ── Greeting row (signed-in users) ─────────────────────────────── */}
      {user && (
        <section aria-label={`Good ${daypart}, ${firstName}`} className="px-4 pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xl font-semibold tracking-tight text-foreground">
                Good {daypart}, {firstName} 👋
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">Let's save on your healthcare today.</p>
            </div>
            <img
              src={user?.avatarUrl || portraitFor(user.name)}
              alt=""
              aria-hidden
              className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-border"
              loading="lazy"
            />
          </div>
        </section>
      )}

      <section aria-label="Search healthcare discounts" className="px-4 pt-2">
        <button
          onClick={() => navigate("/search")}
          className="pressable flex h-12 w-full items-center gap-3 rounded-2xl bg-secondary px-4 text-left transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          role="search"
          aria-label="Search doctors, tests, hospitals"
        >
          <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="text-sm text-muted-foreground">
            {hero.searchPlaceholder?.slice(0, 42) ?? "Search doctors, tests, hospitals…"}
          </span>
        </button>
      </section>

      {/* ── Category grid — 4 cols of mint tiles + More ──────────────────────── */}
      <section aria-label="Browse by category" className="px-4 pt-5">
        <div className="grid grid-cols-4 gap-2.5">
          {gridCategories.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate(`/search?category=${c.slug}`)}
              aria-label={`Browse ${c.name}`}
              className="pressable flex flex-col items-center gap-1.5 rounded-2xl py-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="grid h-16 w-full place-items-center rounded-2xl bg-accent transition-colors hover:bg-primary/15">
                <CategoryIcon icon={c.icon} className="h-6 w-6 text-primary" />
              </span>
              <span className="text-center text-[0.6875rem] font-semibold leading-tight text-foreground">{c.name}</span>
            </button>
          ))}
          <button
            onClick={() => navigate("/search")}
            aria-label="Browse all categories"
            className="pressable flex flex-col items-center gap-1.5 rounded-2xl py-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="grid h-16 w-full place-items-center rounded-2xl bg-accent transition-colors hover:bg-primary/15">
              <LayoutGrid className="h-6 w-6 text-primary" />
            </span>
            <span className="text-center text-[0.6875rem] font-semibold leading-tight text-foreground">More</span>
          </button>
        </div>
      </section>

      {/* ── Deals near you — horizontal snap carousel ────────────────────────── */}
      <section aria-label="Deals near you" className="pt-6">
        <div className="flex items-end justify-between px-4">
          <h2 className="text-lg font-bold tracking-tight text-ink">Deals near you</h2>
          <button
            onClick={() => navigate("/search?view=offers")}
            className="inline-flex items-center gap-0.5 text-[0.8125rem] font-semibold text-primary"
          >
            View all <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {trendingLoading ? (
          <div className="mt-3 flex gap-3 overflow-hidden px-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <CardSkeleton key={i} className="min-w-[300px]" />
            ))}
          </div>
        ) : trendingError ? (
          <div className="px-4">
            <ErrorState
              title="Couldn't load offers"
              body="Please check your connection and try again."
              onRetry={() => setRetryKey((k) => k + 1)}
            />
          </div>
        ) : !trending || trending.offers.length === 0 ? (
          <div className="px-4 pt-2">
            <EmptyState
              icon={Search}
              title="No live offers right now"
              body="Agencies in this area haven't posted offers yet."
              action={
                <Button variant="outline" className="rounded-full" onClick={() => navigate("/search")}>
                  Browse all partners
                </Button>
              }
            />
          </div>
        ) : (
          <div className="no-scrollbar mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2" role="list">
            {trending.offers.map((offer) => (
              /* No h-full here: flex stretch (align-items:stretch) equalises the
                 wrappers to the tallest card — h-full would resolve against an
                 indefinite container height and defeat the stretch. OfferCard's
                 own h-full then fills the equalised wrapper. */
              <div key={offer.id} role="listitem" className="w-[330px] shrink-0 snap-start">
                <OfferCard offer={offer} onSaveToggle={toggle} saved={savedIds.has(offer.id)} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Verified partners (compact 1-col provider cards) ─────────────────── */}
      <section aria-label="Verified healthcare partners" className="px-4 pt-4">
        <div className="flex items-end justify-between">
          <h2 className="text-lg font-bold tracking-tight text-ink">Verified partners</h2>
          <button
            onClick={() => navigate("/search?tab=agencies")}
            className="inline-flex items-center gap-0.5 text-[0.8125rem] font-semibold text-primary"
          >
            See all <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {trendingLoading ? (
          <div className="mt-3 space-y-3">
            <CardSkeleton /><CardSkeleton />
          </div>
        ) : trendingError ? (
          <div className="pt-2"><ErrorState onRetry={() => setRetryKey((k) => k + 1)} /></div>
        ) : (
          <div className="mt-3 space-y-3">
            {(trending?.agencies ?? []).slice(0, 4).map((agency) => (
              <AgencyCard key={agency.id} agency={agency} onSaveToggle={toggle} saved={savedIds.has(agency.id)} />
            ))}
          </div>
        )}
      </section>

      {/* ── How MediSave works (compact) ─────────────────────────────────────── */}
      {steps.length > 0 && (
        <section aria-label="How MediSave works" className="mt-8 bg-secondary/70 px-4 py-7">
          <h2 className="text-lg font-bold tracking-tight text-ink">How MediSave works</h2>
          <div className="mt-4 space-y-3">
            {steps.map((step) => (
              <div key={step.n} className="card-soft flex items-start gap-3.5 p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-base font-bold text-primary-foreground">
                  {step.n}
                </span>
                <div>
                  <h3 className="text-[0.9375rem] font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Trust strip (compact) ─────────────────────────────────────────────── */}
      {trustItems.length > 0 && (
        <section aria-label="Why trust MediSave" className="px-4 pt-7">
          <h2 className="text-lg font-bold tracking-tight text-ink">Built on transparency</h2>
          <div className="mt-4 space-y-3">
            {trustItems.map((item, i) => (
              <TrustItem key={i} icon={item.icon} title={item.title} body={item.body} />
            ))}
          </div>
        </section>
      )}

      {/* ── Testimonials (compact) ───────────────────────────────────────────── */}
      {boot.testimonials.length > 0 && (
        <section aria-label="Customer stories" className="mt-8 bg-secondary/70 px-4 py-7">
          <h2 className="text-lg font-bold tracking-tight text-ink">What people say</h2>
          <div className="no-scrollbar mt-4 flex snap-x gap-3 overflow-x-auto pb-1">
            {boot.testimonials.map((t) => (
              <figure key={t.id} className="card-soft flex w-[280px] shrink-0 snap-start flex-col gap-2.5 p-4">
                <div className="flex items-center gap-1" aria-label={`Rated ${t.rating} out of 5`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={cn("h-3.5 w-3.5", i < t.rating ? "fill-current text-rating" : "text-muted-foreground/30")} aria-hidden />
                  ))}
                </div>
                <blockquote className="flex-1 text-[0.8125rem] leading-relaxed text-foreground">“{t.quote}”</blockquote>
                <figcaption className="flex items-center gap-2 text-xs text-muted-foreground">
                  <img src={portraitFor(t.name)} alt="" aria-hidden className="h-8 w-8 rounded-full object-cover" loading="lazy" />
                  <span>
                    <span className="block font-semibold text-foreground">{t.name}</span>
                    <span>{[t.role, t.city].filter(Boolean).join(" · ")}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ── Partner acquisition banner (compact forest card) ─────────────────── */}
      <section aria-label="Partner with MediSave" className="px-4 pt-7">
        <div className="ink-panel relative overflow-hidden rounded-3xl px-5 py-7 text-white">
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[0.6875rem] font-semibold">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> For clinics, labs &amp; pharmacies
          </span>
          <h2 className="mt-3 text-xl font-bold leading-tight">
            {partnerBanner.headline ?? "Partner with MediSave"}
          </h2>
          <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-white/85">
            {partnerBanner.sub ?? "Fill empty slots and reach new patients in your city."}
          </p>
          <Button
            onClick={() => navigate("/signup?role=agency")}
            className="mt-4 min-h-11 rounded-full bg-white px-5 text-sm font-semibold text-[#1d1d1f] hover:bg-white/90"
          >
            {partnerBanner.cta ?? "Become a partner"} <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </section>

      {/* ── FAQ (compact) ─────────────────────────────────────────────────────── */}
      {boot.faqs.length > 0 && (
        <section aria-label="Frequently asked questions" className="px-4 pt-7">
          <h2 className="text-lg font-bold tracking-tight text-ink">FAQs</h2>
          <Accordion type="single" collapsible className="card-soft mt-3 px-4">
            {boot.faqs.map((f, i) => (
              <AccordionItem key={f.id} value={`faq-${i}`} className="border-border last:border-0">
                <AccordionTrigger className="py-3.5 text-left text-[0.8125rem] font-semibold text-foreground hover:text-primary hover:no-underline">
                  {f.question}
                </AccordionTrigger>
                <AccordionContent className="pb-4 text-[0.8125rem] leading-relaxed text-muted-foreground">
                  {f.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      )}

      <section aria-label="Disclaimer" className="px-4 pt-6">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/60 px-4 py-3.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-xs leading-relaxed text-muted-foreground">
            MediSave does not provide medical advice or emergency services. For emergencies, contact your local
            emergency service immediately. Discounts apply to listed services only — always review offer terms
            before booking.
          </p>
        </div>
      </section>
    </div>
  );
}
