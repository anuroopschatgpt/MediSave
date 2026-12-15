"use client";

import * as React from "react";
import { CalendarClock, Camera, FileText, Loader2, Plus, Save, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/client/api";
import { ErrorState, StatusBadge } from "@/components/shared/bits";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LoadingCards, fmtDate, useAsync } from "./partner-ui";
import type { PortalSectionProps } from "./PartnerPortal";

// ─── Profile: grouped form cards + submit-for-approval flow ───────────────────

interface AgencyDocument {
  id: string;
  type: string;
  fileName: string;
  status: string;
  createdAt?: string;
}

interface ProfileAgency {
  id: string; name: string; legalName: string | null; categoryId: string; cityId: string; localityId: string | null;
  addressLine1: string; addressLine2: string | null; landmark: string | null; pincode: string | null;
  phone: string | null; whatsapp: string | null; email: string | null; website: string | null; about: string | null;
  hours: Record<string, { open?: string; close?: string; closed?: boolean }> | null;
  contactPerson: string | null; payAtAgency: boolean;
  gstin: string | null; pan: string | null; regNumber: string | null;
  bank: { accountName?: string; accountNumber?: string; ifsc?: string; bankName?: string } | null;
  status: string; statusReason: string | null;
  logoText: string | null; logoUrl: string | null;
  documents: AgencyDocument[];
}

interface ProfileData {
  agency: ProfileAgency;
  ownerEmail: string;
  categories: Array<{ id: string; name: string }>;
  cities: Array<{ id: string; name: string; localities: Array<{ id: string; name: string }> }>;
}

interface ProfileForm {
  name: string; legalName: string; contactPerson: string;
  categoryId: string; cityId: string; localityId: string;
  addressLine1: string; addressLine2: string; landmark: string; pincode: string;
  phone: string; whatsapp: string; email: string; website: string; about: string;
  hours: Record<string, { open: string; close: string; closed: boolean }>;
  payAtAgency: boolean;
  gstin: string; pan: string; regNumber: string;
  bank: { accountName: string; accountNumber: string; ifsc: string; bankName: string };
}

const DAYS: Array<{ key: string; label: string }> = [
  { key: "mon", label: "Monday" }, { key: "tue", label: "Tuesday" }, { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" }, { key: "fri", label: "Friday" }, { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

const DOC_TYPES = [
  { value: "GST_CERT", label: "GST certificate" },
  { value: "PAN", label: "PAN card" },
  { value: "REGISTRATION", label: "Business registration" },
  { value: "ID_PROOF", label: "Owner ID proof" },
  { value: "OTHER", label: "Other document" },
];

const DEFAULT_HOURS = Object.fromEntries(
  DAYS.map((d) => [d.key, { open: "09:00", close: "18:00", closed: false }])
) as ProfileForm["hours"];

function formFromAgency(a: ProfileAgency): ProfileForm {
  const hours = { ...DEFAULT_HOURS };
  for (const d of DAYS) {
    const row = a.hours?.[d.key];
    if (row) hours[d.key] = { open: row.open ?? "09:00", close: row.close ?? "18:00", closed: !!row.closed };
  }
  return {
    name: a.name ?? "", legalName: a.legalName ?? "", contactPerson: a.contactPerson ?? "",
    categoryId: a.categoryId ?? "", cityId: a.cityId ?? "", localityId: a.localityId ?? "",
    addressLine1: a.addressLine1 ?? "", addressLine2: a.addressLine2 ?? "", landmark: a.landmark ?? "",
    pincode: a.pincode ?? "",
    phone: a.phone ?? "", whatsapp: a.whatsapp ?? "", email: a.email ?? "", website: a.website ?? "",
    about: a.about ?? "",
    hours, payAtAgency: a.payAtAgency,
    gstin: a.gstin ?? "", pan: a.pan ?? "", regNumber: a.regNumber ?? "",
    bank: {
      accountName: a.bank?.accountName ?? "", accountNumber: a.bank?.accountNumber ?? "",
      ifsc: a.bank?.ifsc ?? "", bankName: a.bank?.bankName ?? "",
    },
  };
}

export default function ProfileSection({ agencyStatus, refreshSession }: PortalSectionProps) {
  const { data, loading, error, reload } = useAsync<ProfileData>(() => api.get<ProfileData>("/api/partner/profile"), []);
  const [form, setForm] = React.useState<ProfileForm | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [newDocs, setNewDocs] = React.useState<Array<{ type: string; fileName: string }>>([]);
  const [docType, setDocType] = React.useState("REGISTRATION");
  const [docName, setDocName] = React.useState("");
  // Display picture upload state (kept above early returns — hooks order rules)
  const logoInputRef = React.useRef<HTMLInputElement>(null);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);

  React.useEffect(() => {
    if (data?.agency) setForm(formFromAgency(data.agency));
  }, [data]);

  if (loading) return <LoadingCards count={4} />;
  if (error || !data || !form) return <ErrorState body={error ?? undefined} onRetry={reload} />;

  const agency = data.agency;
  const selectedCity = data.cities.find((c) => c.id === form.cityId);
  const localities = selectedCity?.localities ?? [];

  const set = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const setBank = (key: keyof ProfileForm["bank"], value: string) =>
    setForm((f) => (f ? { ...f, bank: { ...f.bank, [key]: value } } : f));

  const setHour = (key: string, patch: Partial<ProfileForm["hours"]["mon"]>) =>
    setForm((f) => (f ? { ...f, hours: { ...f.hours, [key]: { ...f.hours[key], ...patch } } } : f));

  const completion = [
    !!form.name, !!form.categoryId, !!form.cityId, !!form.addressLine1, !!form.phone, !!form.about,
    !!form.bank.accountNumber && !!form.bank.ifsc, agency.documents.length + newDocs.length > 0,
  ].filter(Boolean).length;

  const save = async () => {
    setSaving(true);
    try {
      await api.put("/api/partner/profile", {
        name: form.name.trim(),
        legalName: form.legalName.trim() || undefined,
        categoryId: form.categoryId || undefined,
        cityId: form.cityId || undefined,
        localityId: form.localityId || undefined,
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim() || undefined,
        landmark: form.landmark.trim() || undefined,
        pincode: form.pincode.trim() || undefined,
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim() || undefined,
        email: form.email.trim() || undefined,
        website: form.website.trim() || undefined,
        about: form.about.trim(),
        hours: form.hours,
        contactPerson: form.contactPerson.trim() || undefined,
        payAtAgency: form.payAtAgency,
        gstin: form.gstin.trim() || undefined,
        pan: form.pan.trim() || undefined,
        regNumber: form.regNumber.trim() || undefined,
        bank: {
          accountName: form.bank.accountName.trim(),
          accountNumber: form.bank.accountNumber.trim(),
          ifsc: form.bank.ifsc.trim(),
          bankName: form.bank.bankName.trim(),
        },
        ...(newDocs.length ? { documents: newDocs } : {}),
      });
      toast.success("Profile saved.");
      setNewDocs([]);
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const submitForApproval = async () => {
    setSubmitting(true);
    try {
      const res = await api.put<{ success: boolean; status?: string; message?: string }>("/api/partner/profile", { action: "SUBMIT" });
      toast.success(res.message ?? "Application submitted for review.");
      await refreshSession();
      reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) toast.error(e.message, { duration: 7000 });
      else toast.error(e instanceof Error ? e.message : "Could not submit for approval.");
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = ["DRAFT", "CHANGES_REQUESTED", "REJECTED"].includes(agency.status);

  const addDoc = () => {
    const name = docName.trim();
    if (!name) {
      toast.error("Enter the document file name first.");
      return;
    }
    setNewDocs((d) => [...d, { type: docType, fileName: name }]);
    setDocName("");
  };

  // ── Display picture: upload from device → /api/uploads → saved as agency logoUrl ──
  const onPickLogo = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = ""; // allow re-picking the same file later
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Photo is too large — please pick one under 5 MB.");
      return;
    }
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { url } = await api.postForm<{ url: string }>("/api/uploads", fd);
      await api.put("/api/partner/profile", { logoUrl: url });
      await reload();
      await refreshSession();
      toast.success("Display picture updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload the display picture.");
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="navy-heading text-xl sm:text-2xl">Agency profile</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Keep these details current — customers and the MediSave review team rely on them. Signed in as {data.ownerEmail}.
        </p>
      </div>

      {/* Display picture — uploaded from the device, shown as the agency icon pic */}
      <div className="card-soft flex items-center gap-4 p-4 sm:p-5">
        {agency.logoUrl ? (
          <img
            src={agency.logoUrl}
            alt={`${agency.name} display picture`}
            className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-sm ring-2 ring-accent"
          />
        ) : (
          <span
            aria-hidden
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-teal-600 to-teal-700 text-lg font-bold text-white shadow-sm"
          >
            {agency.logoText ?? "MS"}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Display picture</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            Shown as the icon pic of your agency on customer cards and your portal.
          </p>
        </div>
        <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={onPickLogo} aria-label="Upload agency display picture from device" />
        <button
          type="button"
          disabled={uploadingLogo}
          onClick={() => logoInputRef.current?.click()}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-border bg-white px-4 text-sm font-semibold text-primary transition hover:bg-accent disabled:opacity-60"
        >
          {uploadingLogo ? (
            <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Uploading…</>
          ) : (
            <><Camera className="h-4 w-4" aria-hidden /> Upload</>
          )}
        </button>
      </div>

      {/* Sticky submit banner */}
      {canSubmit && (
        <div className="sticky top-[64px] z-20 rounded-2xl border border-amber-200 bg-amber-50/95 px-4 py-3.5 shadow-sm backdrop-blur md:top-[68px]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <Send className="h-4.5 w-4.5 shrink-0 text-amber-600" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {agency.status === "DRAFT" ? "Ready for review?" : "Resubmit for approval"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {agency.status === "CHANGES_REQUESTED" && agency.statusReason
                    ? `Reviewer note: ${agency.statusReason}`
                    : "Save your changes first, then submit the application."}
                </p>
              </div>
            </div>
            <button
              onClick={submitForApproval}
              disabled={submitting}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-amber-600 px-5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden />
              {submitting ? "Submitting…" : "Submit for approval"}
            </button>
          </div>
        </div>
      )}

      {/* Completion meter */}
      <div className="card-soft p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">Profile completeness</p>
          <span className="text-xs font-medium text-muted-foreground">{completion}/8 key details</span>
        </div>
        <Progress value={(completion / 8) * 100} className="mt-2.5 h-2" aria-label="Profile completeness" />
      </div>

      {/* Business identity */}
      <FormCard title="Business identity" sub="The name customers see, plus official details.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Agency name" required htmlFor="pf-name">
            <Input id="pf-name" value={form.name} onChange={(e) => set("name", e.target.value)} className="h-11" maxLength={120} />
          </Field>
          <Field label="Legal entity name" htmlFor="pf-legal">
            <Input id="pf-legal" value={form.legalName} onChange={(e) => set("legalName", e.target.value)} className="h-11" placeholder="e.g. NovaCare Health Pvt. Ltd." />
          </Field>
          <Field label="Contact person" htmlFor="pf-person">
            <Input id="pf-person" value={form.contactPerson} onChange={(e) => set("contactPerson", e.target.value)} className="h-11" />
          </Field>
          <div className="flex items-end justify-between gap-3 rounded-xl border border-border p-3.5 sm:col-span-1">
            <div>
              <Label htmlFor="pf-payatagency" className="cursor-pointer">Accept pay-at-agency reservations</Label>
              <p className="text-xs text-muted-foreground">Customers can reserve now and pay at your counter.</p>
            </div>
            <Switch id="pf-payatagency" checked={form.payAtAgency} onCheckedChange={(v) => set("payAtAgency", v)} />
          </div>
        </div>
      </FormCard>

      {/* Location */}
      <FormCard title="Location" sub="Where customers find you.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="pf-category">
            <Select
              value={form.categoryId || undefined}
              onValueChange={(v) => set("categoryId", v)}
            >
              <SelectTrigger id="pf-category" className="h-11 w-full rounded-xl" aria-label="Category">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {data.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="City" htmlFor="pf-city">
            <Select
              value={form.cityId || undefined}
              onValueChange={(v) => {
                const nextCity = data.cities.find((c) => c.id === v);
                const stillValid = nextCity?.localities.some((l) => l.id === form.localityId);
                setForm((f) => (f ? { ...f, cityId: v, localityId: stillValid ? f.localityId : "" } : f));
              }}
            >
              <SelectTrigger id="pf-city" className="h-11 w-full rounded-xl" aria-label="City">
                <SelectValue placeholder="Select a city" />
              </SelectTrigger>
              <SelectContent>
                {data.cities.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Locality" htmlFor="pf-locality">
            <Select value={form.localityId || undefined} onValueChange={(v) => set("localityId", v)} disabled={!form.cityId}>
              <SelectTrigger id="pf-locality" className="h-11 w-full rounded-xl" aria-label="Locality">
                <SelectValue placeholder={form.cityId ? "Select a locality" : "Pick a city first"} />
              </SelectTrigger>
              <SelectContent>
                {localities.map((l) => (
                  <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="PIN code" htmlFor="pf-pincode">
            <Input id="pf-pincode" value={form.pincode} onChange={(e) => set("pincode", e.target.value)} className="h-11" inputMode="numeric" maxLength={6} />
          </Field>
          <Field label="Address line 1" required htmlFor="pf-addr1" className="sm:col-span-2">
            <Input id="pf-addr1" value={form.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} className="h-11" placeholder="Street, building, shop number" />
          </Field>
          <Field label="Address line 2" htmlFor="pf-addr2" className="sm:col-span-2">
            <Input id="pf-addr2" value={form.addressLine2} onChange={(e) => set("addressLine2", e.target.value)} className="h-11" />
          </Field>
          <Field label="Landmark" htmlFor="pf-landmark" className="sm:col-span-2">
            <Input id="pf-landmark" value={form.landmark} onChange={(e) => set("landmark", e.target.value)} className="h-11" placeholder="e.g. Opposite City Mall" />
          </Field>
        </div>
      </FormCard>

      {/* Contact */}
      <FormCard title="Contact" sub="Shown to customers on your agency page.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone" required htmlFor="pf-phone">
            <Input id="pf-phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} className="h-11" inputMode="tel" />
          </Field>
          <Field label="WhatsApp" htmlFor="pf-whatsapp">
            <Input id="pf-whatsapp" value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} className="h-11" inputMode="tel" />
          </Field>
          <Field label="Email" htmlFor="pf-email">
            <Input id="pf-email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className="h-11" />
          </Field>
          <Field label="Website" htmlFor="pf-website">
            <Input id="pf-website" value={form.website} onChange={(e) => set("website", e.target.value)} className="h-11" placeholder="https://" />
          </Field>
        </div>
      </FormCard>

      {/* About */}
      <FormCard title="About your agency" sub="Describe your services factually — avoid clinical claims (e.g. “guaranteed cure”, “best treatment”).">
        <Textarea
          id="pf-about"
          aria-label="About your agency"
          value={form.about}
          onChange={(e) => set("about", e.target.value)}
          rows={4}
          placeholder="e.g. Multi-speciality clinic offering consultations, diagnostics and pharmacy services with trained staff and a clean waiting area."
        />
      </FormCard>

      {/* Operating hours */}
      <FormCard title="Operating hours" sub="Customers see open/closed status based on these times.">
        <ul className="space-y-2.5">
          {DAYS.map((d) => {
            const row = form.hours[d.key];
            return (
              <li key={d.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border px-3.5 py-2.5">
                <span className="w-20 text-sm font-medium text-foreground">{d.label}</span>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <Switch checked={row.closed} onCheckedChange={(v) => setHour(d.key, { closed: v })} aria-label={`${d.label} closed`} />
                  Closed
                </label>
                <div className={cn("ml-auto flex items-center gap-2", row.closed && "pointer-events-none opacity-40")}>
                  <Input
                    type="time"
                    aria-label={`${d.label} opening time`}
                    value={row.open}
                    onChange={(e) => setHour(d.key, { open: e.target.value })}
                    className="h-10 w-30 rounded-lg text-sm"
                  />
                  <span className="text-xs text-muted-foreground">to</span>
                  <Input
                    type="time"
                    aria-label={`${d.label} closing time`}
                    value={row.close}
                    onChange={(e) => setHour(d.key, { close: e.target.value })}
                    className="h-10 w-30 rounded-lg text-sm"
                  />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Use 24-hour times (e.g. 09:00 – 18:00).
        </p>
      </FormCard>

      {/* Compliance */}
      <FormCard title="Compliance" sub="Used by the MediSave verification team — kept private.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="GSTIN" htmlFor="pf-gstin">
            <Input id="pf-gstin" value={form.gstin} onChange={(e) => set("gstin", e.target.value.toUpperCase())} className="h-11" />
          </Field>
          <Field label="PAN" htmlFor="pf-pan">
            <Input id="pf-pan" value={form.pan} onChange={(e) => set("pan", e.target.value.toUpperCase())} className="h-11" />
          </Field>
          <Field label="Registration number" htmlFor="pf-reg">
            <Input id="pf-reg" value={form.regNumber} onChange={(e) => set("regNumber", e.target.value)} className="h-11" />
          </Field>
        </div>
      </FormCard>

      {/* Bank details */}
      <FormCard title="Payout bank details" sub="Settlements for online bookings are transferred here.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account holder name" required htmlFor="pf-accname">
            <Input id="pf-accname" value={form.bank.accountName} onChange={(e) => setBank("accountName", e.target.value)} className="h-11" />
          </Field>
          <Field label="Bank name" htmlFor="pf-bankname">
            <Input id="pf-bankname" value={form.bank.bankName} onChange={(e) => setBank("bankName", e.target.value)} className="h-11" />
          </Field>
          <Field label="Account number" required htmlFor="pf-accno">
            <Input id="pf-accno" value={form.bank.accountNumber} onChange={(e) => setBank("accountNumber", e.target.value)} className="h-11" inputMode="numeric" />
          </Field>
          <Field label="IFSC code" required htmlFor="pf-ifsc">
            <Input id="pf-ifsc" value={form.bank.ifsc} onChange={(e) => setBank("ifsc", e.target.value.toUpperCase())} className="h-11" />
          </Field>
        </div>
      </FormCard>

      {/* Documents */}
      <FormCard title="Verification documents" sub="Attach proofs the review team can check.">
        {agency.documents.length > 0 && (
          <ul className="space-y-2" aria-label="Uploaded documents">
            {agency.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/70 px-3.5 py-2.5">
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate text-sm text-foreground">{d.fileName}</span>
                  <span className="rounded bg-background px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                    {DOC_TYPES.find((t) => t.value === d.type)?.label ?? d.type}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {d.createdAt && <span className="text-xs text-muted-foreground">{fmtDate(d.createdAt)}</span>}
                  <StatusBadge status={d.status} />
                </span>
              </li>
            ))}
          </ul>
        )}

        {newDocs.length > 0 && (
          <ul className="mt-2 space-y-2" aria-label="Documents to attach on save">
            {newDocs.map((d, i) => (
              <li key={`${i}-${d.fileName}`} className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-primary/40 bg-accent/50 px-3.5 py-2.5">
                <span className="truncate text-sm text-foreground">
                  <Plus className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                  {DOC_TYPES.find((t) => t.value === d.type)?.label ?? d.type}: {d.fileName}
                </span>
                <button onClick={() => setNewDocs((arr) => arr.filter((_, idx) => idx !== i))} className="text-xs font-semibold text-red-600 hover:underline">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 grid gap-2 sm:grid-cols-[200px_1fr_auto]">
          <Select value={docType} onValueChange={setDocType}>
            <SelectTrigger className="h-11 w-full rounded-xl" aria-label="Document type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DOC_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={docName}
            onChange={(e) => setDocName(e.target.value)}
            placeholder="File name, e.g. gst-certificate.pdf"
            aria-label="Document file name"
            className="h-11"
          />
          <button
            type="button"
            onClick={addDoc}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition hover:bg-accent"
          >
            <Plus className="h-4 w-4" aria-hidden /> Add document
          </button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          In this demo, file names are recorded; connect real file storage before launch.
        </p>
      </FormCard>

      {/* Save */}
      <div className="sticky bottom-4 z-20">
        <div className="card-soft flex items-center justify-between gap-3 p-3.5 sm:px-5">
          <p className="text-xs text-muted-foreground sm:text-sm">Changes apply to your public agency page after saving.</p>
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden />
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </div>
    </div>
  );
}

function FormCard({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="card-soft p-4 sm:p-6">
      <h3 className="text-base font-semibold text-foreground sm:text-lg">{title}</h3>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Field({ label, htmlFor, required, children, className }: { label: string; htmlFor?: string; required?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </Label>
      {children}
    </div>
  );
}
