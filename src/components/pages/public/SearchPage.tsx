"use client";

import * as React from "react";
import {
  SlidersHorizontal, Search, MapPin, Star, Wallet, BadgeCheck,
  Map as MapIcon, List as ListIcon, ArrowLeft, ChevronLeft, ChevronRight, HeartPulse, Check,
} from "lucide-react";
import { useApp } from "@/lib/client/store";
import { useHashRoute, navigate } from "@/lib/client/router";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { localityDistance, localityPin, offerImageFor, coverFor } from "@/lib/imagery";
import { EmptyState, ErrorState, CardSkeleton, CategoryIcon, DiscountBadge, RatingStars } from "@/components/shared/bits";
import { OfferCard, AgencyCard, useSaved, type OfferCardData, type AgencyCardData } from "@/components/shared/cards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useDocTitle } from "./helpers";

// ─── SearchPage — storyboard S8/S9/S13/S14/S15/S16 ───────────────────────────

const SORTS = ["recommended", "discount", "price_asc", "price_desc", "rating", "nearest"] as const;
type SortKey = (typeof SORTS)[number];

const SORT_LABELS: Record<SortKey, string> = {
  recommended: "Recommended",
  discount: "Highest discount",
  price_asc: "Lowest price",
  price_desc: "Highest price",
  rating: "Highest rated",
  nearest: "Nearest to me",
};

interface Filters {
  q: string;
  category: string;
  city: string; // slug, "" = all cities
  locality: string; // locality id
  minDiscount: number; // 0–20 (%), matches the max discount MediSave offers
  minRating: number; // 0 | 3.5 | 4 | 4.5
  maxKm: number; // demo distance filter (client-side, computed from locality)
  payAtAgency: boolean;
  verified: boolean;
  sort: SortKey;
}

const DEFAULT_FILTERS: Filters = {
  q: "", category: "", city: "", locality: "",
  minDiscount: 0, minRating: 0, maxKm: 0,
  payAtAgency: false, verified: false, sort: "recommended",
};

function parseFilters(sp: URLSearchParams): Filters {
  const sortRaw = sp.get("sort") as SortKey | null;
  return {
    q: sp.get("q") ?? "",
    category: sp.get("category") ?? "",
    city: sp.get("city") ?? "",
    locality: sp.get("locality") ?? "",
    minDiscount: Math.min(20, Math.max(0, Number(sp.get("minDiscount")) || 0)),
    minRating: Number(sp.get("minRating")) || 0,
    maxKm: Math.min(20, Math.max(0, Number(sp.get("maxKm")) || 0)),
    payAtAgency: sp.get("payAtAgency") === "1",
    verified: sp.get("verified") === "1",
    sort: sortRaw && SORTS.includes(sortRaw) ? sortRaw : "recommended",
  };
}

function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.category) p.set("category", f.category);
  if (f.city) p.set("city", f.city);
  if (f.locality) p.set("locality", f.locality);
  if (f.minDiscount > 0) p.set("minDiscount", String(f.minDiscount));
  if (f.minRating > 0) p.set("minRating", String(f.minRating));
  if (f.maxKm > 0) p.set("maxKm", String(f.maxKm));
  if (f.payAtAgency) p.set("payAtAgency", "1");
  if (f.verified) p.set("verified", "1");
  if (f.sort !== "recommended") p.set("sort", f.sort);
  return p.toString();
}

interface SearchResponse {
  agencies: AgencyCardData[];
  offers: OfferCardData[];
  counts: { agencies: number; offers: number; offset?: number; returnedOffers?: number };
}

const PAGE_SIZE = 12;

/** Preset chip rows for the Diagnostics / Pharmacy category screens (S13/S14).
 *  Each preset maps onto EXISTING query params (q keyword / sort) only. */
function presetChipsFor(category: string): Array<{ label: string; patch: Partial<Filters> }> | null {
  if (category === "diagnostics") {
    return [
      { label: "Popular", patch: { q: "", sort: "recommended" } },
      { label: "Health Packages", patch: { q: "checkup", sort: "recommended" } },
      { label: "Near Me", patch: { q: "", sort: "nearest" } },
    ];
  }
  if (category === "pharmacy") {
    return [
      { label: "Popular", patch: { q: "", sort: "recommended" } },
      { label: "Diabetes", patch: { q: "accu", sort: "recommended" } },
      { label: "Wellness", patch: { q: "vitamin", sort: "recommended" } },
    ];
  }
  return null;
}

export default function SearchPage() {
  const { boot, ready, city, setCity } = useApp();
  const route = useHashRoute();
  const { savedIds, toggle } = useSaved();

  const [filters, setFilters] = React.useState<Filters>(() => parseFilters(route.query));
  const [qInput, setQInput] = React.useState(filters.q);
  const [tab, setTab] = React.useState<"offers" | "agencies">(
    route.query.get("tab") === "agencies" ? "agencies" : "offers"
  );
  const [data, setData] = React.useState<SearchResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [retryKey, setRetryKey] = React.useState(0);
  const [pages, setPages] = React.useState(1);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [view, setView] = React.useState<"list" | "map">(
    route.query.get("view") === "map" ? "map" : "list"
  );
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [activePin, setActivePin] = React.useState(0);

  const pushedRef = React.useRef<string | null>(null);
  const cityAppliedRef = React.useRef(false);
  const viewParam = route.query.get("view") ?? ""; // "offers" | "map" | "" — preserved across filter syncs
  const filterKey = React.useMemo(() => {
    const base = filtersToQuery(filters);
    if (!viewParam) return base;
    return base ? `${base}&view=${viewParam}` : `view=${viewParam}`;
  }, [filters, viewParam]);
  const queryKey = route.query.toString();

  const update = React.useCallback((patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
  }, []);

  // ── Route → state (browser back/forward, links from other pages) ──────────
  React.useEffect(() => {
    if (queryKey === pushedRef.current) return;
    const parsed = parseFilters(route.query);
    setFilters(parsed);
    setQInput(parsed.q);
  }, [queryKey]);

  // ── Apply the globally selected city once (when URL has no city param) ────
  React.useEffect(() => {
    if (cityAppliedRef.current || !ready) return;
    cityAppliedRef.current = true;
    if (route.query.get("city")) return; // URL wins over global city
    if (city !== "all") update({ city });
  }, [ready]);

  // ── State → route (deep-linkable, replace so history isn't spammed) ───────
  React.useEffect(() => {
    if (filterKey === queryKey) return;
    pushedRef.current = filterKey;
    navigate(`/search${filterKey ? `?${filterKey}` : ""}`, { replace: true });
  }, [filterKey, queryKey]);

  // New filters reset pagination
  React.useEffect(() => {
    setPages(1);
  }, [filterKey]);

  // ── Debounced search text (300ms) ──────────────────────────────────────────
  React.useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.q === qInput ? f : { ...f, q: qInput }));
    }, 300);
    return () => clearTimeout(t);
  }, [qInput]);

  // ── Fetch (debounced 250ms so slider drags don't spam requests) ───────────
  React.useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true);
      setError(false);
      try {
        const params = new URLSearchParams(filterKey);
        params.set("limit", String(PAGE_SIZE));
        params.set("offset", String((pages - 1) * PAGE_SIZE));
        const res = await api.get<SearchResponse>(`/api/public/search?${params.toString()}`);
        if (pages > 1) {
          // "Load more" — append the next page to the existing offers
          setData((prev) => (prev ? { ...res, offers: [...prev.offers, ...res.offers] } : res));
        } else {
          setData(res);
        }
      } catch {
        if (pages === 1) setError(true);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [filterKey, retryKey, pages]);

  const loadMore = () => {
    setLoadingMore(true);
    setPages((p) => p + 1);
  };

  const categories = boot?.categories ?? [];
  const cities = boot?.cities ?? [];
  const activeCity = cities.find((c) => c.slug === filters.city);
  const localities = activeCity?.localities ?? [];

  const activeCount = React.useMemo(() => {
    const f = filters;
    return [
      f.q.trim(), f.category, f.city, f.locality,
      f.minDiscount > 0 ? "1" : "",
      f.minRating > 0 ? "1" : "", f.maxKm > 0 ? "1" : "", f.payAtAgency ? "1" : "", f.verified ? "1" : "",
    ].filter(Boolean).length;
  }, [filters]);

  const clearAll = () => {
    setFilters((f) => ({ ...DEFAULT_FILTERS, sort: f.sort }));
    setQInput("");
  };

  const changeCity = (slug: string) => {
    update({ city: slug === "all" ? "" : slug, locality: "" });
    setCity(slug);
  };

  // Client-side re-sorting + demo distance filtering (locality-derived km)
  const withinKm = (locName: string | null | undefined) =>
    !filters.maxKm || (locName ? localityDistance(locName) <= filters.maxKm : false);
  const offers = React.useMemo(() => {
    let list = (data?.offers ?? []).filter((o) => withinKm(o.agency?.locality?.name));
    list = [...list];
    if (filters.sort === "rating") {
      list.sort((a, b) => (b.agency?.ratingAvg ?? 0) - (a.agency?.ratingAvg ?? 0));
    } else if (filters.sort === "nearest") {
      const d = (o: OfferCardData) => localityDistance(o.agency?.locality?.name ?? "");
      list.sort((a, b) => d(a) - d(b));
    }
    return list;
  }, [data, filters.sort, filters.maxKm]);

  const agencies = React.useMemo(() => {
    let list = (data?.agencies ?? []).filter((a) => withinKm(a.locality?.name));
    if (filters.sort === "nearest") {
      const d = (a: AgencyCardData) => localityDistance(a.locality?.name ?? "");
      list = [...list].sort((a, b) => d(a) - d(b));
    }
    return list;
  }, [data, filters.sort, filters.maxKm]);
  const counts = data?.counts ?? { agencies: 0, offers: 0 };
  const offersShown = offers.length;
  const hasMore = offersShown < counts.offers;

  // ── Offers view (S15) — static promo screen built on top of the same route ─
  const isOffersView = route.query.get("view") === "offers";

  useDocTitle(
    isOffersView
      ? "Offers — save on healthcare | MediSave"
      : filters.q.trim()
        ? `“${filters.q.trim()}” — healthcare offers | MediSave`
        : "Search verified healthcare offers | MediSave"
  );

  if (isOffersView) {
    return <OffersView />;
  }

  const activeCategory = categories.find((c) => c.slug === filters.category);
  const presets = presetChipsFor(filters.category);
  const isCategoryVariant = !!presets;
  const headerTitle = activeCategory ? activeCategory.name : "";
  const searchPlaceholder = filters.category === "pharmacy" ? "Search medicines…" : "Search doctors, tests…";

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[480px] bg-white pb-6">
      {/* Screen-reader result announcements (Finding 4) */}
      <p role="status" aria-live="polite" className="sr-only">
        {loading
          ? "Loading results"
          : error
            ? "Could not load results"
            : `${counts.offers} offers and ${counts.agencies} verified partners found`}
      </p>

      {/* ── Sticky header: back + search pill + filters (S8) ────────────────── */}
      <header className="sticky top-0 z-30 bg-white pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2 px-4">
          <button
            onClick={() => (window.history.length > 1 ? window.history.back() : navigate("/"))}
            aria-label="Go back"
            className="pressable grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-ink transition hover:bg-accent"
          >
            <ArrowLeft className="h-4.5 w-4.5" aria-hidden />
          </button>
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder={headerTitle || searchPlaceholder}
              aria-label="Search healthcare offers"
              className="h-11 rounded-full border-0 bg-secondary pl-10 text-sm"
            />
          </div>
          <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
            <SheetTrigger asChild>
              <button
                aria-label={`Filters${activeCount > 0 ? ` — ${activeCount} active` : ""}`}
                className="pressable relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-ink transition hover:bg-accent"
              >
                <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden />
                {activeCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[0.625rem] font-bold text-primary-foreground">
                    {activeCount}
                  </span>
                )}
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="flex h-[92dvh] flex-col rounded-t-3xl p-0">
              <SheetHeader className="flex flex-row items-center justify-between px-5 pb-2 pt-5">
                <SheetTitle className="text-2xl font-bold tracking-tight text-ink">Filters</SheetTitle>
                <button onClick={clearAll} className="min-h-11 px-2 text-sm font-semibold text-primary hover:underline">
                  Reset
                </button>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-5 pb-4 scrollbar-thin">
                <FilterPanel
                  filters={filters}
                  update={update}
                  qValue={qInput}
                  onQChange={setQInput}
                  categories={categories}
                  cities={cities}
                  localities={localities}
                  onCityChange={changeCity}
                  onClear={clearAll}
                  loadingBoot={!ready}
                  moreOpen={moreOpen}
                  setMoreOpen={setMoreOpen}
                />
              </div>
              <div className="border-t border-border bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button
                  onClick={() => setFiltersOpen(false)}
                  className="pressable h-[52px] w-full rounded-full bg-ink text-base font-semibold text-white transition hover:bg-[#0e231b] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  Apply Filters
                </button>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Counts + sort */}
        <div className="mt-2.5 flex items-center justify-between gap-2 px-4">
          <p className="text-xs text-muted-foreground" aria-hidden>
            {loading ? "Loading results…" : `${Math.max(counts.offers, counts.agencies)}+ Results`}
          </p>
          <Label htmlFor="sort" className="sr-only">Sort results</Label>
          <Select value={filters.sort} onValueChange={(v) => update({ sort: v as SortKey })}>
            <SelectTrigger id="sort" aria-label="Sort results" className="h-8 w-fit gap-1 rounded-full border-0 bg-secondary px-3 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((s) => (
                <SelectItem key={s} value={s}>{SORT_LABELS[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Chip row — preset chips (S13/S14) or category chips (S8) */}
        <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto px-4 pb-0.5">
          {isCategoryVariant ? (
            presets!.map((p) => {
              const active =
                (p.label === "Popular" && !filters.q && filters.sort === "recommended") ||
                (p.label !== "Popular" && p.patch.q === filters.q && p.patch.sort === filters.sort) ||
                (p.label === "Near Me" && filters.sort === "nearest");
              return (
                <button
                  key={p.label}
                  onClick={() => update(p.patch)}
                  aria-pressed={active}
                  className={cn(
                    "min-h-9 shrink-0 rounded-full px-4 text-[0.8125rem] font-semibold transition",
                    active ? "bg-ink text-white" : "bg-accent text-primary hover:bg-primary/15"
                  )}
                >
                  {p.label}
                </button>
              );
            })
          ) : (
            <>
              <button
                onClick={() => update({ category: "" })}
                aria-pressed={filters.category === ""}
                className={cn(
                  "min-h-9 shrink-0 rounded-full px-4 text-[0.8125rem] font-semibold transition",
                  filters.category === "" ? "bg-ink text-white" : "bg-accent text-primary hover:bg-primary/15"
                )}
              >
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => update({ category: c.slug })}
                  aria-pressed={filters.category === c.slug}
                  className={cn(
                    "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-semibold transition",
                    filters.category === c.slug ? "bg-ink text-white" : "bg-accent text-primary hover:bg-primary/15"
                  )}
                >
                  {c.name}
                </button>
              ))}
            </>
          )}
        </div>
      </header>

      {/* ── Offers / Agencies segmented tabs ─────────────────────────────────── */}
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-1">
        <div role="tablist" aria-label="Result type" className="flex rounded-full bg-secondary p-1">
          {(
            [
              { key: "offers", label: `Offers (${loading ? "…" : counts.offers})` },
              { key: "agencies", label: `Agencies (${loading ? "…" : counts.agencies})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "min-h-9 rounded-full px-4 text-[0.8125rem] font-semibold transition",
                tab === t.key ? "bg-white text-primary shadow-sm" : "text-muted-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === "agencies" && (
          <div role="radiogroup" aria-label="Result view" className="flex rounded-full bg-primary p-1">
            <button
              role="radio"
              aria-checked={view === "list"}
              onClick={() => setView("list")}
              className={cn(
                "inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition",
                view === "list" ? "bg-white text-primary shadow-sm" : "text-white/85"
              )}
            >
              <ListIcon className="h-3.5 w-3.5" /> List
            </button>
            <button
              role="radio"
              aria-checked={view === "map"}
              onClick={() => setView("map")}
              className={cn(
                "inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition",
                view === "map" ? "bg-white text-primary shadow-sm" : "text-white/85"
              )}
            >
              <MapIcon className="h-3.5 w-3.5" /> Map
            </button>
          </div>
        )}
      </div>

      {/* ── Results ──────────────────────────────────────────────────────────── */}
      {tab === "offers" ? (
        <section aria-label="Offer results" className="space-y-3 px-4">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => <CardSkeleton key={i} />)
          ) : error ? (
            <ErrorState
              title="Couldn't load results"
              body="Please check your connection and try again."
              onRetry={() => setRetryKey((k) => k + 1)}
            />
          ) : offers.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No results found"
              body="Try removing some filters or searching a different area."
              action={<Button className="rounded-full" onClick={clearAll}>Clear filters</Button>}
            />
          ) : (
            <>
              {offers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} onSaveToggle={toggle} saved={savedIds.has(offer.id)} />
              ))}
              {hasMore && (
                <div className="flex flex-col items-center gap-2 pt-2">
                  <Button variant="outline" disabled={loadingMore} onClick={loadMore} className="min-h-11 rounded-full px-6">
                    {loadingMore ? "Loading…" : "Load more offers"}
                  </Button>
                  <p className="text-xs text-muted-foreground">Showing {offersShown} of {counts.offers}</p>
                </div>
              )}
            </>
          )}
        </section>
      ) : view === "map" ? (
        /* ── Map view (S16) — pastel map + green pins + floating provider card ── */
        <section aria-label="Providers map" className="px-4">
          {loading ? (
            <Skeleton className="h-[420px] rounded-3xl" />
          ) : error ? (
            <ErrorState onRetry={() => setRetryKey((k) => k + 1)} />
          ) : agencies.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No providers found"
              body="Try removing some filters or searching a different area."
              action={<Button className="rounded-full" onClick={clearAll}>Clear filters</Button>}
            />
          ) : (
            <MapView
              agencies={agencies}
              activePin={Math.min(activePin, agencies.length - 1)}
              onActiveChange={setActivePin}
            />
          )}
        </section>
      ) : (
        <section aria-label="Provider results" className="space-y-3 px-4">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => <CardSkeleton key={i} />)
          ) : error ? (
            <ErrorState onRetry={() => setRetryKey((k) => k + 1)} />
          ) : agencies.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No results found"
              body="Try removing some filters or searching a different area."
              action={<Button className="rounded-full" onClick={clearAll}>Clear filters</Button>}
            />
          ) : (
            agencies.map((agency) => (
              <AgencyCard key={agency.id} agency={agency} onSaveToggle={toggle} saved={savedIds.has(agency.id)} />
            ))
          )}
        </section>
      )}

      {!ready && (
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Skeleton className="h-3 w-3 rounded-full" /> Loading categories…
        </div>
      )}
    </div>
  );
}

// ─── Map view (S16) ───────────────────────────────────────────────────────────

function MapView({
  agencies, activePin, onActiveChange,
}: {
  agencies: AgencyCardData[];
  activePin: number;
  onActiveChange: (i: number) => void;
}) {
  const active = agencies[activePin];
  const best = active?.topOffers?.[0];
  return (
    <div className="relative overflow-hidden rounded-3xl border border-border">
      <div className="relative h-[400px]">
        <img src="/images/map-city.png" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        {agencies.slice(0, 8).map((a, i) => {
          const pin = localityPin(a.locality?.name ?? a.name);
          const isActive = i === activePin;
          return (
            <button
              key={a.id}
              onClick={() => onActiveChange(i)}
              aria-label={`Show ${a.name} on map`}
              aria-pressed={isActive}
              className="absolute -translate-x-1/2 -translate-y-full transition-transform"
              style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            >
              <span
                className={cn(
                  "grid place-items-center rounded-full bg-primary text-white shadow-lg transition-all",
                  isActive ? "h-10 w-10 ring-[3px] ring-white" : "h-7 w-7 ring-2 ring-primary/25"
                )}
              >
                <MapPin className={isActive ? "h-5 w-5" : "h-3.5 w-3.5"} />
              </span>
            </button>
          );
        })}
        {/* Bottom floating provider card */}
        {active && (
          <button
            onClick={() => navigate(`/agency/${active.slug}`)}
            className="card-soft pressable absolute inset-x-3 bottom-3 flex items-center gap-3 p-3 text-left"
            aria-label={`Open ${active.name}`}
          >
            <img src={coverFor(active.category?.icon)} alt="" aria-hidden className="h-14 w-14 shrink-0 rounded-xl object-cover" loading="lazy" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-foreground">{active.name}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {active.locality?.name} · ★ {active.ratingAvg > 0 ? active.ratingAvg.toFixed(1) : "New"} ({active.ratingCount})
              </span>
            </span>
            {best ? (
              <span className="flex shrink-0 flex-col items-end">
                <DiscountBadge pct={best.discountPct} />
                <span className="mt-0.5 text-[0.625rem] font-medium text-muted-foreground">on bill amount</span>
              </span>
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
          </button>
        )}
      </div>
      {/* Pin pager hint */}
      <div className="flex items-center justify-between border-t border-border bg-white px-4 py-2.5">
        <p className="text-xs text-muted-foreground">
          Tap a pin to explore providers
        </p>
        <div className="flex gap-1.5">
          <button
            onClick={() => onActiveChange((activePin - 1 + Math.min(agencies.length, 8)) % Math.min(agencies.length, 8))}
            aria-label="Previous provider pin"
            className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-ink transition hover:bg-accent"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => onActiveChange((activePin + 1) % Math.min(agencies.length, 8))}
            aria-label="Next provider pin"
            className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-ink transition hover:bg-accent"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Offers view (S15) — forest hero + stacked photo promo cards ─────────────

const OFFER_PROMOS = [
  {
    img: "/images/offer-diagnostic.png",
    title: "Up to 20% Off",
    sub: "on selected diagnostic tests",
    to: "/search?category=diagnostics&sort=discount",
  },
  {
    img: "/images/offer-dental.png",
    title: "15% Off",
    sub: "on dental cleaning",
    to: "/search?category=dental",
  },
  {
    img: "/images/offer-eye.png",
    title: "10% Off",
    sub: "eye checkup & vision test",
    to: "/search?category=eye-care",
  },
  {
    img: "/images/offer-package.png",
    title: "Exclusive Health Packages",
    sub: "for a healthier you",
    to: "/search?q=checkup",
  },
];

function OffersView() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[480px] bg-white pb-8">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          onClick={() => (window.history.length > 1 ? window.history.back() : navigate("/"))}
          aria-label="Go back"
          className="pressable grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-ink transition hover:bg-accent"
        >
          <ArrowLeft className="h-4.5 w-4.5" aria-hidden />
        </button>
        <h1 className="text-xl font-bold tracking-tight text-ink">Offers</h1>
      </header>

      {/* Forest hero */}
      <section aria-label="Save more, live healthier" className="px-4">
        <div className="forest-gradient relative flex h-36 flex-col justify-center overflow-hidden rounded-3xl px-6">
          <HeartPulse aria-hidden className="pointer-events-none absolute -right-4 -top-4 h-32 w-32 text-white/10" strokeWidth={1.5} />
          <HeartPulse aria-hidden className="pointer-events-none absolute -bottom-8 right-16 h-20 w-20 text-white/8" strokeWidth={1.5} />
          <p className="text-[1.55rem] font-bold leading-tight text-white">Save More</p>
          <p className="text-[1.55rem] font-bold leading-tight text-white/90">Live Healthier</p>
        </div>
      </section>

      {/* Stacked photo promo cards */}
      <section aria-label="Featured offer categories" className="space-y-3.5 px-4 pt-5">
        {OFFER_PROMOS.map((p) => (
          <button
            key={p.title}
            onClick={() => navigate(p.to)}
            className="pressable group relative flex h-36 w-full items-stretch overflow-hidden rounded-3xl text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <div className="w-[46%] shrink-0 bg-secondary">
              <img src={p.img} alt="" aria-hidden className="h-full w-full object-cover" loading="lazy" />
            </div>
            <div className="relative flex-1 bg-[#0a3f2b]">
              <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0e6b45]/90 to-[#0a3f2b]" />
              <div className="relative flex h-full flex-col justify-center gap-1 p-4 text-white">
                <p className="text-lg font-bold leading-tight">{p.title}</p>
                <p className="text-xs leading-snug text-white/85">{p.sub}</p>
                <span className="mt-1.5 inline-flex w-fit items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[0.6875rem] font-semibold backdrop-blur">
                  View offers <ChevronRight className="h-3 w-3" aria-hidden />
                </span>
              </div>
            </div>
          </button>
        ))}
      </section>

      <p className="px-6 pt-6 text-center text-xs leading-relaxed text-muted-foreground">
        Discounts apply to listed services only — always review offer terms before booking.
      </p>
    </div>
  );
}

// ─── Filter panel (S9) — storyboard bottom sheet ─────────────────────────────

function FilterPanel({
  filters, update, qValue, onQChange, categories, cities, localities, onCityChange, onClear, loadingBoot, moreOpen, setMoreOpen,
}: {
  filters: Filters;
  update: (patch: Partial<Filters>) => void;
  qValue: string;
  onQChange: (v: string) => void;
  categories: Array<{ id: string; name: string; slug: string }>;
  cities: Array<{ id: string; name: string; slug: string; localities: Array<{ id: string; name: string }> }>;
  localities: Array<{ id: string; name: string }>;
  onCityChange: (slug: string) => void;
  onClear: () => void;
  loadingBoot: boolean;
  moreOpen: boolean;
  setMoreOpen: (v: boolean) => void;
}) {
  return (
    <div className="space-y-6">
      {/* Distance (storyboard 9 — demo distances derived from locality) */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <Label className="text-sm font-bold text-ink">Distance</Label>
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
            {filters.maxKm > 0 ? `${filters.maxKm} km` : "Any"}
          </span>
        </div>
        <Slider
          aria-label="Maximum distance"
          value={[filters.maxKm]}
          onValueChange={([v]) => update({ maxKm: v })}
          min={0}
          max={20}
          step={1}
        />
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>Any</span><span>10 km</span><span>20 km</span>
        </div>
      </div>

      {/* Categories — checkbox rows (single-select; keeps the API's category param) */}
      <div>
        <Label className="mb-2 block text-sm font-bold text-ink">Categories</Label>
        <div className="space-y-1">
          {categories.map((c) => {
            const checked = filters.category === c.slug;
            return (
              <button
                key={c.id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => update({ category: checked ? "" : c.slug })}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left transition hover:bg-secondary/60"
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition",
                    checked ? "border-primary bg-primary text-white" : "border-border bg-white"
                  )}
                >
                  {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
                <span className={cn("text-sm", checked ? "font-semibold text-foreground" : "text-foreground/90")}>{c.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* More filters — existing advanced controls, grouped & collapsed */}
      <Collapsible open={moreOpen} onOpenChange={setMoreOpen}>
        <CollapsibleTrigger className="group flex min-h-11 w-full items-center justify-between rounded-xl bg-secondary px-4 text-sm font-bold text-ink transition hover:bg-accent">
          More filters
          <ChevronRight className="h-4 w-4 transition-transform group-data-[state=open]:rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-4 space-y-5">
          {/* Keyword */}
          <div>
            <Label htmlFor="f-q" className="mb-1.5 block text-xs font-semibold text-foreground">Keyword</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="f-q"
                value={qValue}
                onChange={(e) => onQChange(e.target.value)}
                placeholder="Clinic, service, area…"
                className="h-11 rounded-xl border-0 bg-secondary pl-9"
              />
            </div>
          </div>

          {/* City */}
          <div>
            <Label className="mb-1.5 block text-xs font-semibold text-foreground">City</Label>
            <CitySelect cities={cities} value={filters.city} onChange={onCityChange} />
          </div>

          {/* Locality (depends on city) */}
          <div>
            <Label className="mb-1.5 block text-xs font-semibold text-foreground">Locality</Label>
            <LocalitySelect
              localities={localities}
              value={filters.locality}
              disabled={!filters.city}
              onChange={(v) => update({ locality: v })}
            />
            {!filters.city && <p className="mt-1 text-xs text-muted-foreground">Pick a city to see localities</p>}
          </div>

          {/* Min discount (prices are never shown — discount % is the only lever) */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label className="text-xs font-semibold text-foreground">Min discount</Label>
              <span className="text-xs font-bold text-primary">{filters.minDiscount > 0 ? `${filters.minDiscount}%+` : "Any"}</span>
            </div>
            <Slider
              aria-label="Minimum discount percentage"
              value={[filters.minDiscount]}
              onValueChange={([v]) => update({ minDiscount: v })}
              min={0}
              max={20}
              step={5}
            />
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>Any</span><span>10%</span><span>20%</span>
            </div>
          </div>

          {/* Min rating chips */}
          <div>
            <Label className="mb-2 block text-xs font-semibold text-foreground">
              <Star className="mr-1 inline h-3.5 w-3.5 text-rating" aria-hidden />Rating
            </Label>
            <div className="flex flex-wrap gap-2">
              {[
                { v: 0, label: "Any" },
                { v: 4.5, label: "4.5+" },
                { v: 4, label: "4.0+" },
                { v: 3.5, label: "3.5+" },
              ].map((r) => (
                <button
                  key={r.v}
                  onClick={() => update({ minRating: r.v })}
                  aria-pressed={filters.minRating === r.v}
                  className={cn(
                    "min-h-11 rounded-full border px-3.5 text-xs font-semibold transition",
                    filters.minRating === r.v ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground hover:border-primary/40"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Switches */}
          <div className="space-y-3 rounded-xl bg-secondary/70 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="f-pay" className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Wallet className="h-3.5 w-3.5 text-primary" aria-hidden /> Pay at agency
              </Label>
              <Switch
                id="f-pay"
                checked={filters.payAtAgency}
                onCheckedChange={(v) => update({ payAtAgency: v })}
                aria-label="Only show offers that can be paid at the agency"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="f-verified" className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <BadgeCheck className="h-3.5 w-3.5 text-primary" aria-hidden /> Verified only
              </Label>
              <Switch
                id="f-verified"
                checked={filters.verified}
                onCheckedChange={(v) => update({ verified: v })}
                aria-label="Only show verified agencies"
              />
            </div>
          </div>

          {loadingBoot && (
            <p className="text-xs text-muted-foreground">Loading cities…</p>
          )}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

// ─── Select helpers (wired to the shared filter state) ─────────────────────

function CitySelect({ cities, value, onChange }: { cities: Array<{ id: string; name: string; slug: string }>; value: string; onChange: (slug: string) => void }) {
  return (
    <Select value={value || "all"} onValueChange={onChange}>
      <SelectTrigger aria-label="Filter by city" className="min-h-11 rounded-xl border-0 bg-secondary">
        <MapPin className="h-4 w-4 text-primary" aria-hidden />
        <SelectValue placeholder="All cities" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All cities</SelectItem>
        {cities.map((c) => (
          <SelectItem key={c.id} value={c.slug}>{c.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function LocalitySelect({ localities, value, disabled, onChange }: { localities: Array<{ id: string; name: string }>; value: string; disabled: boolean; onChange: (v: string) => void }) {
  return (
    <Select
      value={value || undefined}
      onValueChange={(v) => onChange(v === "any" ? "" : v)}
      disabled={disabled}
    >
      <SelectTrigger aria-label="Filter by locality" className="min-h-11 rounded-xl border-0 bg-secondary">
        <SelectValue placeholder={disabled ? "Choose a city first" : "All localities"} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="any">All localities</SelectItem>
        {localities.map((l) => (
          <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
