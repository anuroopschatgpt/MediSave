"use client";

import * as React from "react";
import { MapPin, ArrowRight, Building2 } from "lucide-react";
import { navigate } from "@/lib/client/router";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { CategoryIcon, EmptyState, ErrorState, CardSkeleton } from "@/components/shared/bits";
import { AgencyCard, useSaved, type AgencyCardData } from "@/components/shared/cards";
import { Button } from "@/components/ui/button";
import { JsonLd, useDocTitle, useMetaDescription } from "./helpers";

// ─── CityLandingPage — SEO landing for a city's healthcare offers ────────────

interface LandingData {
  landing: {
    slug: string;
    headline: string;
    subtext: string;
    metaTitle: string;
    metaDescription: string;
    city: { name: string; slug: string };
  };
  agencies: AgencyCardData[];
  categories: Array<{ id: string; name: string; slug: string; icon: string; blurb?: string | null }>;
}

export default function CityLandingPage({ slug }: { slug: string }) {
  const [data, setData] = React.useState<LandingData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [notFound, setNotFound] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [retryKey, setRetryKey] = React.useState(0);
  const { savedIds, toggle } = useSaved();

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setNotFound(false);
      setError(false);
      try {
        const res = await api.get<LandingData>(`/api/public/city/${encodeURIComponent(slug)}`);
        if (!cancelled) setData(res);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof Error && "status" in e && (e as { status?: number }).status === 404) setNotFound(true);
        else setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, retryKey]);

  useDocTitle(data?.landing.metaTitle || "City offers | MediSave");
  useMetaDescription(data?.landing.metaDescription);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <SkeletonHero />
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <EmptyState
          icon={MapPin}
          title="Page not found"
          body="We don't have a landing page for this location yet. Try searching offers across all cities."
          action={<Button className="rounded-full" onClick={() => navigate("/search")}>Browse all offers</Button>}
        />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <ErrorState
          title="Couldn't load this page"
          body="Please check your connection and try again."
          onRetry={() => setRetryKey((k) => k + 1)}
        />
      </div>
    );
  }

  const { landing, agencies, categories } = data;

  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: landing.metaTitle,
    description: landing.metaDescription,
    about: { "@type": "Place", name: landing.city.name },
  };

  return (
    <div className="pb-10">
      <JsonLd data={ld} />

      {/* Single-city service banner (v1: Bangalore only) */}
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <p className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
          MediSave currently operates in {landing.city.name} only — more cities coming soon.
        </p>
      </div>

      {/* Hero */}
      <section aria-label={`${landing.city.name} offers`} className="bg-gradient-to-b from-accent/70 via-background to-background">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-white px-3 py-1 text-xs font-semibold text-primary shadow-sm">
            <MapPin className="h-3.5 w-3.5" aria-hidden /> {landing.city.name}
          </span>
          <h1 className="navy-heading mt-4 max-w-2xl text-2xl font-bold leading-tight sm:text-4xl">{landing.headline}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{landing.subtext}</p>

          {/* Category chips → filtered search in this city */}
          <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1">
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => navigate(`/search?city=${landing.city.slug}&category=${c.slug}`)}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-white px-3.5 text-xs font-semibold text-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
              >
                <CategoryIcon icon={c.icon} className="h-3.5 w-3.5 text-primary" />
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Agencies */}
      <section aria-label={`Verified partners in ${landing.city.name}`} className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="navy-heading text-xl sm:text-2xl">Verified partners in {landing.city.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {agencies.length} partner{agencies.length === 1 ? "" : "s"} · pay online or at the partner
            </p>
          </div>
          <button
            onClick={() => navigate(`/search?city=${landing.city.slug}`)}
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            View all in {landing.city.name} <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {agencies.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No partners listed here yet"
            body={`We're onboarding verified partners in ${landing.city.name}. Meanwhile, browse offers in other cities.`}
            action={<Button className="rounded-full" onClick={() => navigate("/search")}>Browse all cities</Button>}
          />
        ) : (
          <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4")}>
            {agencies.map((a) => (
              <AgencyCard key={a.id} agency={a} onSaveToggle={toggle} saved={savedIds.has(a.id)} />
            ))}
          </div>
        )}
      </section>

      {/* SEO footer note */}
      <section aria-label="About offers in this city" className="mx-auto max-w-3xl px-4 pb-6">
        <p className="rounded-2xl border border-border bg-secondary/60 px-4 py-3.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Discounts shown on this page apply to the listed services at each partner and follow the terms on every
          offer — expiry, daily redemption caps and exclusions included. MediSave does not provide medical advice
          or emergency services.
        </p>
      </section>
    </div>
  );
}

function SkeletonHero() {
  return (
    <div className="space-y-4">
      <div className="h-6 w-40 animate-pulse rounded-full bg-muted" />
      <div className="h-10 w-full max-w-xl animate-pulse rounded-xl bg-muted" />
      <div className="h-4 w-full max-w-md animate-pulse rounded bg-muted" />
      <div className="flex gap-2 overflow-hidden pt-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-8 w-24 shrink-0 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
    </div>
  );
}
