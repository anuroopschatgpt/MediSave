"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "@/components/shared/bits";
import { useFetch } from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/bits";
import { Network, Plus, Pencil, Check, X, MapPin, Loader2 } from "lucide-react";

// ─── Taxonomy: categories, cities and localities ─────────────────────────────

interface CategoryRow { id: string; name: string; slug: string; icon: string; active: boolean; _count: { agencies: number } }
interface LocalityRow { id: string; name: string; slug: string }
interface CityRow { id: string; name: string; state: string | null; slug: string; active: boolean; localities: LocalityRow[]; _count: { agencies: number } }

const ICON_PRESETS = ["stethoscope", "microscope", "hospital", "smile", "eye", "pill", "activity", "home"];

export default function AdminTaxonomy() {
  const { data, loading, error, reload } = useFetch<{ categories: CategoryRow[]; cities: CityRow[] }>("/api/admin/taxonomy");

  // add forms
  const [catName, setCatName] = React.useState("");
  const [catIcon, setCatIcon] = React.useState("stethoscope");
  const [addingCat, setAddingCat] = React.useState(false);
  const [cityName, setCityName] = React.useState("");
  const [cityState, setCityState] = React.useState("");
  const [addingCity, setAddingCity] = React.useState(false);
  const [localityCity, setLocalityCity] = React.useState<string | null>(null);
  const [localityName, setLocalityName] = React.useState("");

  // inline rename
  const [rename, setRename] = React.useState<{ type: "CATEGORY" | "CITY" | "LOCALITY"; id: string; name: string } | null>(null);

  const categories = data?.categories ?? [];
  const cities = data?.cities ?? [];

  const create = async (payload: Record<string, unknown>, successMsg: string) => {
    try {
      await api.post("/api/admin/taxonomy", payload);
      toast.success(successMsg);
      reload();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };

  const patch = async (payload: Record<string, unknown>, successMsg: string) => {
    try {
      await api.patch("/api/admin/taxonomy", payload);
      toast.success(successMsg);
      reload();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };

  const submitCategory = async () => {
    if (catName.trim().length < 2) {
      toast.error("Enter a category name.");
      return;
    }
    setAddingCat(true);
    const ok = await create({ type: "CATEGORY", name: catName.trim(), icon: catIcon }, `Category “${catName.trim()}” added.`);
    setAddingCat(false);
    if (ok) { setCatName(""); setCatIcon("stethoscope"); }
  };

  const submitCity = async () => {
    if (cityName.trim().length < 2) {
      toast.error("Enter a city name.");
      return;
    }
    setAddingCity(true);
    const ok = await create({ type: "CITY", name: cityName.trim(), ...(cityState.trim() ? { state: cityState.trim() } : {}) }, `City “${cityName.trim()}” added.`);
    setAddingCity(false);
    if (ok) { setCityName(""); setCityState(""); }
  };

  const submitLocality = async (cityId: string) => {
    if (localityName.trim().length < 2) {
      toast.error("Enter a locality name.");
      return;
    }
    const ok = await create({ type: "LOCALITY", name: localityName.trim(), cityId }, `Locality added.`);
    if (ok) { setLocalityName(""); setLocalityCity(null); }
  };

  if (error) return <ErrorState body={error} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="navy-heading text-lg sm:text-xl">Taxonomy</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Categories power search filters; cities and localities structure the marketplace.</p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* ── Categories ── */}
        <div className="card-soft p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Network className="h-4 w-4 text-primary" /> Categories ({categories.length})</h3>

          <div className="mt-3 max-h-[26rem] space-y-1.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
            {loading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
            {!loading && categories.map((c) => (
              <div key={c.id} className="flex items-center gap-2.5 rounded-xl border border-border/70 px-3 py-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent">
                  <CategoryIcon icon={c.icon} className="h-4.5 w-4.5 text-primary" />
                </span>
                {rename?.id === c.id && rename.type === "CATEGORY" ? (
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    <Input
                      value={rename.name} autoFocus
                      onChange={(e) => setRename({ ...rename, name: e.target.value })}
                      onKeyDown={async (e) => {
                        if (e.key === "Enter" && rename.name.trim().length >= 2) {
                          if (await patch({ type: "CATEGORY", id: c.id, name: rename.name.trim() }, "Category renamed.")) setRename(null);
                        }
                        if (e.key === "Escape") setRename(null);
                      }}
                      className="h-9"
                      aria-label="Category name"
                    />
                    <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label="Save name" onClick={async () => {
                      if (rename.name.trim().length < 2) { toast.error("Name is too short."); return; }
                      if (await patch({ type: "CATEGORY", id: c.id, name: rename.name.trim() }, "Category renamed.")) setRename(null);
                    }}>
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label="Cancel" onClick={() => setRename(null)}><X className="h-4 w-4" /></Button>
                  </span>
                ) : (
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-sm font-medium", !c.active && "text-muted-foreground line-through decoration-border")}>{c.name}</span>
                    <span className="text-xs text-muted-foreground">{c._count.agencies} agencies</span>
                  </span>
                )}
                <Switch checked={c.active} onCheckedChange={(v) => patch({ type: "CATEGORY", id: c.id, active: v }, v ? `${c.name} activated.` : `${c.name} hidden from browse.`)} aria-label={`Toggle category ${c.name}`} />
                <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label={`Rename ${c.name}`} onClick={() => setRename({ type: "CATEGORY", id: c.id, name: c.name })}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>

          {/* Add category */}
          <div className="mt-3 rounded-xl bg-secondary p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Add category</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="e.g. Physiotherapy" className="min-h-11 flex-1" aria-label="New category name" />
              <Select value={catIcon} onValueChange={setCatIcon}>
                <SelectTrigger className="min-h-11 w-full sm:w-40" aria-label="Category icon">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ICON_PRESETS.map((ic) => (
                    <SelectItem key={ic} value={ic}>
                      <span className="flex items-center gap-2"><CategoryIcon icon={ic} className="h-4 w-4" /> {ic}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={submitCategory} disabled={addingCat} className="min-h-11">
                {addingCat ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add
              </Button>
            </div>
          </div>
        </div>

        {/* ── Cities ── */}
        <div className="card-soft p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><MapPin className="h-4 w-4 text-primary" /> Cities ({cities.length})</h3>

          <div className="mt-3 max-h-[26rem] space-y-1.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
            {loading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
            {!loading && cities.map((city) => (
              <div key={city.id} className="rounded-xl border border-border/70 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  {rename?.id === city.id && rename.type === "CITY" ? (
                    <span className="flex min-w-0 flex-1 items-center gap-1.5">
                      <Input
                        value={rename.name} autoFocus className="h-9"
                        onChange={(e) => setRename({ ...rename, name: e.target.value })}
                        onKeyDown={async (e) => {
                          if (e.key === "Enter" && rename.name.trim().length >= 2) {
                            if (await patch({ type: "CITY", id: city.id, name: rename.name.trim() }, "City renamed.")) setRename(null);
                          }
                          if (e.key === "Escape") setRename(null);
                        }}
                        aria-label="City name"
                      />
                      <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label="Save name" onClick={async () => {
                        if (rename.name.trim().length < 2) { toast.error("Name is too short."); return; }
                        if (await patch({ type: "CITY", id: city.id, name: rename.name.trim() }, "City renamed.")) setRename(null);
                      }}><Check className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label="Cancel" onClick={() => setRename(null)}><X className="h-4 w-4" /></Button>
                    </span>
                  ) : (
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sm font-medium", !city.active && "text-muted-foreground line-through decoration-border")}>
                        {city.name}{city.state ? <span className="font-normal text-muted-foreground"> · {city.state}</span> : null}
                      </span>
                      <span className="text-xs text-muted-foreground">{city._count.agencies} agencies · {city.localities.length} localities</span>
                    </span>
                  )}
                  <Switch checked={city.active} onCheckedChange={(v) => patch({ type: "CITY", id: city.id, active: v }, v ? `${city.name} activated.` : `${city.name} hidden.`)} aria-label={`Toggle city ${city.name}`} />
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label={`Rename ${city.name}`} onClick={() => setRename({ type: "CITY", id: city.id, name: city.name })}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {/* Localities chips */}
                {city.localities.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {city.localities.map((l) => (
                      <span key={l.id} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs text-foreground">
                        {l.name}
                      </span>
                    ))}
                  </div>
                )}

                {/* Add locality */}
                {localityCity === city.id ? (
                  <div className="mt-2 flex items-center gap-1.5">
                    <Input
                      value={localityName} autoFocus placeholder="Locality name" className="h-9 flex-1"
                      onChange={(e) => setLocalityName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") submitLocality(city.id); if (e.key === "Escape") setLocalityCity(null); }}
                      aria-label={`New locality in ${city.name}`}
                    />
                    <Button size="sm" className="h-9" onClick={() => submitLocality(city.id)}><Check className="h-3.5 w-3.5" /> Add</Button>
                    <Button size="sm" variant="ghost" className="h-9" onClick={() => setLocalityCity(null)}><X className="h-3.5 w-3.5" /></Button>
                  </div>
                ) : (
                  <button
                    onClick={() => { setLocalityCity(city.id); setLocalityName(""); }}
                    className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    <Plus className="h-3 w-3" /> Add locality
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Add city */}
          <div className="mt-3 rounded-xl bg-secondary p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Add city</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input value={cityName} onChange={(e) => setCityName(e.target.value)} placeholder="e.g. Pune" className="min-h-11 flex-1" aria-label="New city name" />
              <Input value={cityState} onChange={(e) => setCityState(e.target.value)} placeholder="State (e.g. Maharashtra)" className="min-h-11 flex-1" aria-label="State" />
              <Button onClick={submitCity} disabled={addingCity} className="min-h-11">
                {addingCity ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
