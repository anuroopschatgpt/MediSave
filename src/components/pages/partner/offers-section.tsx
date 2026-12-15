"use client";

import * as React from "react";
import { CalendarDays, Pause, Pencil, Play, Plus, Tags, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/client/api";
import { discountPct, formatINR } from "@/lib/money";
import { useApp } from "@/lib/client/store";
import { DiscountBadge, EmptyState, ErrorState, PayLabels, StatusBadge } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { GateCard, LoadingCards, StringListField, daysUntil, fmtDate, useAsync } from "./partner-ui";
import type { PortalSectionProps } from "./PartnerPortal";

// ─── My offers: list + create/edit form, pause / resume / delete ──────────────

interface PartnerOffer {
  id: string;
  title: string;
  description: string | null;
  categoryId: string | null;
  originalPrice: number; // paise
  discountedPrice: number; // paise
  discountPct: number;
  payRoute: string;
  inclusions: string[];
  exclusions: string[];
  terms: string[];
  blackoutDates: string[];
  dailyCap: number | null;
  combinable: boolean;
  startsAt: string | null;
  expiresAt: string;
  status: string;
  statusReason: string | null;
  createdAt: string;
}

interface OfferFormState {
  title: string;
  description: string;
  categoryId: string;
  originalPrice: string;
  discountedPrice: string;
  payRoute: string;
  inclusions: string[];
  exclusions: string[];
  terms: string[];
  blackoutDates: string[];
  dailyCap: string;
  combinable: boolean;
  expiresAt: string;
}

const EMPTY_FORM: OfferFormState = {
  title: "", description: "", categoryId: "",
  originalPrice: "", discountedPrice: "",
  payRoute: "BOTH",
  inclusions: [], exclusions: [], terms: [], blackoutDates: [],
  dailyCap: "", combinable: false,
  expiresAt: "",
};

function isoDay(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function formFromOffer(o: PartnerOffer): OfferFormState {
  return {
    title: o.title,
    description: o.description ?? "",
    categoryId: o.categoryId ?? "",
    originalPrice: String(o.originalPrice / 100),
    discountedPrice: String(o.discountedPrice / 100),
    payRoute: o.payRoute,
    inclusions: o.inclusions ?? [],
    exclusions: o.exclusions ?? [],
    terms: o.terms ?? [],
    blackoutDates: o.blackoutDates ?? [],
    dailyCap: o.dailyCap ? String(o.dailyCap) : "",
    combinable: o.combinable,
    expiresAt: new Date(o.expiresAt).toISOString().slice(0, 10),
  };
}

export default function OffersSection({ agencyStatus, goTo }: PortalSectionProps) {
  const { boot } = useApp();
  const approved = agencyStatus === "APPROVED";
  const { data, loading, error, reload } = useAsync<{ offers: PartnerOffer[] }>(
    () => api.get<{ offers: PartnerOffer[] }>("/api/partner/offers"),
    []
  );

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<PartnerOffer | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<PartnerOffer | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const offers = data?.offers ?? [];
  const categories = boot?.categories ?? [];

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (o: PartnerOffer) => {
    setEditing(o);
    setFormOpen(true);
  };

  const act = async (o: PartnerOffer, action: "PAUSE" | "RESUME") => {
    setBusyId(o.id);
    try {
      const res = await api.patch<{ success: boolean; note?: string }>(`/api/partner/offers/${o.id}`, { action });
      toast.success(res.note ?? (action === "PAUSE" ? "Offer paused." : "Offer is live again."));
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the offer.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusyId(target.id);
    try {
      const res = await api.del<{ success: boolean; deleted: boolean; message?: string }>(`/api/partner/offers/${target.id}`);
      if (res.deleted) toast.success("Offer deleted.");
      else toast.message("Offer paused instead", { description: res.message ?? "This offer has bookings, so it was paused rather than deleted." });
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete the offer.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-xl sm:text-2xl">My offers</h2>
          <p className="mt-1 text-sm text-muted-foreground">Create, edit and control the offers shown on MediSave.</p>
        </div>
        {approved ? (
          <Button onClick={openCreate} className="h-11 rounded-full px-5">
            <Plus className="h-4 w-4" aria-hidden /> New offer
          </Button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0}>
                <Button disabled className="h-11 rounded-full px-5">
                  <Plus className="h-4 w-4" aria-hidden /> New offer
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>Available once your agency is approved</TooltipContent>
          </Tooltip>
        )}
      </div>

      {!approved && (
        <GateCard
          title="Offer creation unlocks after approval"
          body="Your agency needs MediSave approval before offers can be published. Meanwhile, complete your profile so review is quick — you can draft everything else already."
          action={
            <button onClick={() => goTo("profile")} className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              Complete profile
            </button>
          }
        />
      )}

      {loading ? (
        <LoadingCards count={3} />
      ) : error ? (
        <ErrorState body={error} onRetry={reload} />
      ) : offers.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No offers yet"
          body={approved ? "Create your first offer — set a genuine discount, list what's included, and it goes live after review." : "Once approved, you'll create offers here."}
          action={approved ? (
            <button onClick={openCreate} className="mt-1 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              Create your first offer
            </button>
          ) : undefined}
        />
      ) : (
        <ul className="space-y-4">
          {offers.map((o) => (
            <OfferRow
              key={o.id}
              offer={o}
              busy={busyId === o.id}
              onPause={() => act(o, "PAUSE")}
              onResume={() => act(o, "RESUME")}
              onEdit={() => openEdit(o)}
              onDelete={() => setDeleteTarget(o)}
            />
          ))}
        </ul>
      )}

      <OfferFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        onSaved={reload}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="max-w-md rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleteTarget?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              If this offer already has bookings it will be paused instead of deleted, so existing vouchers stay valid.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
            >
              Delete offer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Offer row ────────────────────────────────────────────────────────────────

function OfferRow({
  offer, busy, onPause, onResume, onEdit, onDelete,
}: {
  offer: PartnerOffer;
  busy: boolean;
  onPause: () => void;
  onResume: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const expired = new Date(offer.expiresAt).getTime() < Date.now();
  const showReason = offer.status === "REJECTED" || offer.status === "PENDING_REVIEW";

  return (
    <li className="card-soft p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground sm:text-base">{offer.title}</h3>
            <StatusBadge status={offer.status} />
            {offer.combinable && (
              <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                Combinable
              </span>
            )}
          </div>
          {offer.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{offer.description}</p>}
        </div>
        <div className="text-right">
          <div className="flex flex-wrap items-baseline justify-end gap-1.5">
            <span className="text-lg font-bold text-foreground">{formatINR(offer.discountedPrice)}</span>
            <span className="text-sm line-through opacity-50">{formatINR(offer.originalPrice)}</span>
            <DiscountBadge pct={offer.discountPct} className="!py-0.5 !text-xs" />
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <PayLabels payRoute={offer.payRoute} />
        <span className={cn("inline-flex items-center gap-1", expired ? "font-medium text-amber-600" : "")}>
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          {expired ? "Expired" : `Valid till ${fmtDate(offer.expiresAt)}`}
        </span>
        {offer.dailyCap && (
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" aria-hidden /> Max {offer.dailyCap}/day
          </span>
        )}
        {offer.blackoutDates.length > 0 && (
          <span>Blackout dates: {offer.blackoutDates.length}</span>
        )}
      </div>

      {showReason && offer.statusReason && (
        <p className={cn("mt-3 rounded-xl px-3 py-2 text-xs leading-relaxed", offer.status === "REJECTED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700")}>
          {offer.status === "REJECTED" ? "Rejected — " : "Under review — "}
          {offer.statusReason}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2 border-t border-border/60 pt-3">
        {offer.status === "ACTIVE" && (
          <button
            onClick={onPause}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary disabled:opacity-50"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden /> Pause
          </button>
        )}
        {offer.status === "PAUSED" && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={expired ? 0 : -1}>
                <button
                  onClick={onResume}
                  disabled={busy || expired}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden /> Resume
                </button>
              </span>
            </TooltipTrigger>
            {expired && <TooltipContent>Expired — edit the expiry date to resume</TooltipContent>}
          </Tooltip>
        )}
        <button
          onClick={onEdit}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
        </button>
        <button
          onClick={onDelete}
          disabled={busy}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-100 px-3.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
        </button>
      </div>
    </li>
  );
}

// ─── Offer form dialog (create + edit) ────────────────────────────────────────

function OfferFormDialog({
  open, onOpenChange, editing, categories, onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: PartnerOffer | null;
  categories: Array<{ id: string; name: string }>;
  onSaved: () => void;
}) {
  const isEdit = !!editing;
  const [form, setForm] = React.useState<OfferFormState>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [blackoutDraft, setBlackoutDraft] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setForm(editing ? formFromOffer(editing) : { ...EMPTY_FORM, expiresAt: isoDay(30) });
      setErrors([]);
      setBlackoutDraft("");
    }
  }, [open, editing]);

  const set = <K extends keyof OfferFormState>(key: K, value: OfferFormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const original = Number(form.originalPrice);
  const discounted = Number(form.discountedPrice);
  const pct = Number.isFinite(original) && Number.isFinite(discounted) && original > 0 && discounted > 0
    ? discountPct(Math.round(original * 100), Math.round(discounted * 100))
    : 0;

  const validate = (): string[] => {
    const errs: string[] = [];
    if (form.title.trim().length < 5) errs.push("Offer title must be at least 5 characters.");
    if (!Number.isFinite(original) || original <= 0) errs.push("Enter a valid original price.");
    if (!Number.isFinite(discounted) || discounted <= 0) errs.push("Enter a valid discounted price.");
    if (Number.isFinite(original) && Number.isFinite(discounted) && original > 0 && discounted > 0 && discounted >= original) {
      errs.push("Discounted price must be lower than the original price.");
    }
    if (!form.expiresAt) errs.push("Choose an expiry date.");
    else if (new Date(`${form.expiresAt}T23:59:59`) <= new Date()) errs.push("Choose a future expiry date.");
    if (form.payRoute !== "PAY_AT_AGENCY" && form.inclusions.length === 0) {
      errs.push("List at least one inclusion so customers know what they're paying for online.");
    }
    return errs;
  };

  const addBlackout = () => {
    if (!blackoutDraft) return;
    if (!form.blackoutDates.includes(blackoutDraft)) set("blackoutDates", [...form.blackoutDates, blackoutDraft].sort());
    setBlackoutDraft("");
  };

  const submit = async () => {
    const errs = validate();
    setErrors(errs);
    if (errs.length) return;
    setBusy(true);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      categoryId: form.categoryId || undefined,
      originalPrice: original,
      discountedPrice: discounted,
      payRoute: form.payRoute,
      inclusions: form.inclusions,
      exclusions: form.exclusions,
      terms: form.terms,
      blackoutDates: form.blackoutDates,
      dailyCap: form.dailyCap ? Number(form.dailyCap) : undefined,
      combinable: form.combinable,
      expiresAt: new Date(`${form.expiresAt}T23:59:59`).toISOString(),
    };
    try {
      if (isEdit && editing) {
        const res = await api.patch<{ success: boolean; note?: string }>(`/api/partner/offers/${editing.id}`, payload);
        toast.success("Offer updated", { description: res.note ?? undefined });
      } else {
        const res = await api.post<{ message: string }>("/api/partner/offers", payload);
        toast.success("Offer created", { description: res.message });
      }
      onOpenChange(false);
      onSaved();
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) setErrors([e.message]);
      else toast.error(e instanceof Error ? e.message : "Could not save the offer.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto rounded-2xl sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit offer" : "Create a new offer"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Saving edits to a live offer sends it back for a quick review before it goes live again."
              : "Set an honest discount and describe exactly what customers get. Offers are reviewed before going live."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="offer-title">Offer title *</Label>
            <Input
              id="offer-title"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="e.g. Full body health check-up — 30% off"
              maxLength={120}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="offer-desc">Description</Label>
            <Textarea
              id="offer-desc"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="What's the visit like? Mention duration, what to bring, and who it suits. Avoid clinical or curative claims."
              rows={3}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={form.categoryId || undefined} onValueChange={(v) => set("categoryId", v)}>
              <SelectTrigger className="h-11 w-full rounded-xl" aria-label="Offer category">
                <SelectValue placeholder="Use your agency category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Leave unset to keep your agency's default category.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="offer-original">Original price (₹) *</Label>
              <Input
                id="offer-original"
                type="number"
                min={1}
                inputMode="numeric"
                value={form.originalPrice}
                onChange={(e) => set("originalPrice", e.target.value)}
                placeholder="1200"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-discounted">Discounted price (₹) *</Label>
              <Input
                id="offer-discounted"
                type="number"
                min={1}
                inputMode="numeric"
                value={form.discountedPrice}
                onChange={(e) => set("discountedPrice", e.target.value)}
                placeholder="840"
              />
            </div>
          </div>

          {(pct > 0 || (original > 0 && discounted > 0)) && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary px-3.5 py-2.5">
              {pct > 0 ? (
                <>
                  <DiscountBadge pct={pct} />
                  <span className="text-sm text-muted-foreground">
                    Customer saves <span className="font-semibold text-foreground">{formatINR(Math.round((original - discounted) * 100))}</span>
                  </span>
                </>
              ) : (
                <span className="text-xs text-red-600">Discounted price must be lower than the original price.</span>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>How do customers pay? *</Label>
            <RadioGroup value={form.payRoute} onValueChange={(v) => set("payRoute", v)} className="grid gap-2 sm:grid-cols-3">
              {[
                { value: "ONLINE", title: "Pay online", sub: "Customer pays via MediSave" },
                { value: "PAY_AT_AGENCY", title: "Pay at agency", sub: "Customer pays at your counter" },
                { value: "BOTH", title: "Both", sub: "Customer chooses at checkout" },
              ].map((opt) => (
                <Label
                  key={opt.value}
                  htmlFor={`pay-${opt.value}`}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition",
                    form.payRoute === opt.value ? "border-primary bg-accent/60" : "border-border bg-card hover:bg-secondary"
                  )}
                >
                  <RadioGroupItem id={`pay-${opt.value}`} value={opt.value} className="mt-0.5" />
                  <span>
                    <span className="block text-sm font-semibold text-foreground">{opt.title}</span>
                    <span className="block text-xs text-muted-foreground">{opt.sub}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </div>

          <StringListField
            label="Inclusions"
            required={form.payRoute !== "PAY_AT_AGENCY"}
            hint={form.payRoute === "PAY_AT_AGENCY" ? "What this offer covers." : "Required for online payment — customers must know what they're buying."}
            placeholder="e.g. Doctor consultation"
            items={form.inclusions}
            onChange={(items) => set("inclusions", items)}
            inputLabel="Add inclusion"
          />
          <StringListField
            label="Exclusions"
            hint="Anything not covered — listing these prevents counter disputes."
            placeholder="e.g. Medicines"
            items={form.exclusions}
            onChange={(items) => set("exclusions", items)}
            inputLabel="Add exclusion"
          />
          <StringListField
            label="Terms & conditions"
            hint="e.g. Prior appointment required, valid on weekdays."
            placeholder="e.g. Prior appointment required"
            items={form.terms}
            onChange={(items) => set("terms", items)}
            inputLabel="Add term"
          />

          <div className="space-y-1.5">
            <Label htmlFor="offer-blackout">Blackout dates</Label>
            <p className="text-xs text-muted-foreground">Days when this offer cannot be redeemed (e.g. public holidays).</p>
            {form.blackoutDates.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {form.blackoutDates.map((d) => (
                  <li key={d} className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-foreground">
                    {fmtDate(d)}
                    <button
                      type="button"
                      onClick={() => set("blackoutDates", form.blackoutDates.filter((x) => x !== d))}
                      className="text-red-600 hover:underline"
                      aria-label={`Remove blackout date ${d}`}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <Input
                id="offer-blackout"
                type="date"
                value={blackoutDraft}
                onChange={(e) => setBlackoutDraft(e.target.value)}
                className="flex-1"
              />
              <button
                type="button"
                onClick={addBlackout}
                className="h-10 shrink-0 rounded-xl bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition hover:bg-accent"
              >
                Add date
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="offer-cap">Daily redemption cap</Label>
              <Input
                id="offer-cap"
                type="number"
                min={1}
                inputMode="numeric"
                value={form.dailyCap}
                onChange={(e) => set("dailyCap", e.target.value)}
                placeholder="Optional — e.g. 10"
              />
              <p className="text-xs text-muted-foreground">Limit redemptions per day to protect your counter capacity.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-expiry">Expiry date *</Label>
              <Input
                id="offer-expiry"
                type="date"
                min={isoDay(1)}
                value={form.expiresAt}
                onChange={(e) => set("expiresAt", e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Must be at least tomorrow.</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3.5">
            <div>
              <Label htmlFor="offer-combinable" className="cursor-pointer">Combinable with other offers</Label>
              <p className="text-xs text-muted-foreground">Allow customers to stack platform coupons on top of this offer.</p>
            </div>
            <Switch id="offer-combinable" checked={form.combinable} onCheckedChange={(v) => set("combinable", v)} />
          </div>

          {errors.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3" role="alert">
              {errors.map((err) => (
                <li key={err} className="text-sm text-red-700">• {err}</li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy} className="rounded-full px-6">
            {busy ? "Saving…" : isEdit ? "Save changes" : "Create offer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
