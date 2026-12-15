"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { useFetch } from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/bits";
import {
  CreditCard, Percent, Settings2, LifeBuoy, ShieldCheck, Globe2, Save, TriangleAlert, KeyRound, Loader2,
} from "lucide-react";

// ─── Platform settings ───────────────────────────────────────────────────────

interface PlatformSettings {
  currency: string; country: string; taxLabel: string; taxPct: number;
  commissionPct: number; platformFeePaise: number; bookingFeePaise: number;
  payoutScheduleDays: number; cancellationWindowHours: number;
  supportEmail: string; supportPhone: string;
  gatewayMode: "SANDBOX" | "LIVE"; gatewayProvider: string;
  requireOfferModeration: boolean; abandonedCheckoutEnabled: boolean;
}

function Group({ icon: Icon, title, description, children }: {
  icon: React.ComponentType<{ className?: string }>; title: string; description?: string; children: React.ReactNode;
}) {
  return (
    <div className="card-soft p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent">
          <Icon className="h-4.5 w-4.5 text-primary" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      <div className="space-y-3.5">{children}</div>
    </div>
  );
}

function NumField({ id, label, value, onChange, min, max, suffix, help }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  min?: number; max?: number; suffix?: string; help?: string;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} type="number" min={min} max={max} value={value} onChange={(e) => onChange(e.target.value)} className="min-h-11 pr-8" />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{suffix}</span>}
      </div>
      {help && <p className="text-xs text-muted-foreground">{help}</p>}
    </div>
  );
}

export default function AdminSettings() {
  const { data, loading, error, reload } = useFetch<{ settings: PlatformSettings }>("/api/admin/settings");
  const [form, setForm] = React.useState<PlatformSettings | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (data?.settings) setForm(data.settings);
  }, [data]);

  const set = <K extends keyof PlatformSettings>(k: K, v: PlatformSettings[K]) =>
    setForm((f) => (f ? { ...f, [k]: v } : f));

  const save = async () => {
    if (!form) return;
    setBusy(true);
    setSaveError(null);
    try {
      await api.put("/api/admin/settings", {
        gatewayMode: form.gatewayMode,
        gatewayProvider: form.gatewayProvider.trim(),
        commissionPct: Number(form.commissionPct),
        platformFeePaise: Math.round(Number(form.platformFeePaise) * 100),
        bookingFeePaise: Math.round(Number(form.bookingFeePaise) * 100),
        taxLabel: form.taxLabel.trim(),
        taxPct: Number(form.taxPct),
        payoutScheduleDays: Number(form.payoutScheduleDays),
        cancellationWindowHours: Number(form.cancellationWindowHours),
        supportEmail: form.supportEmail.trim(),
        supportPhone: form.supportPhone.trim(),
        requireOfferModeration: form.requireOfferModeration,
        abandonedCheckoutEnabled: form.abandonedCheckoutEnabled,
      });
      toast.success("Settings saved — changes apply to new bookings immediately.");
      reload();
    } catch (e) {
      const msg = (e as Error).message;
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  if (error) return <ErrorState body={error} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-lg sm:text-xl">Settings</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Fees, payouts, support contacts and platform guardrails.</p>
        </div>
        <Button onClick={save} disabled={busy || !form} className="min-h-11">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {busy ? "Saving…" : "Save changes"}
        </Button>
      </div>

      {loading || !form ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-56 w-full rounded-2xl" />)}
        </div>
      ) : (
        <>
          {/* LIVE-mode 409 error surfaces here */}
          {saveError && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4" role="alert">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p className="text-sm text-red-700">{saveError}</p>
            </div>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-2">
            {/* Payments */}
            <Group icon={CreditCard} title="Payments" description="Checkout gateway and capture mode.">
              <div className="space-y-1">
                <Label>Gateway mode</Label>
                <Select value={form.gatewayMode} onValueChange={(v) => set("gatewayMode", v as "SANDBOX" | "LIVE")}>
                  <SelectTrigger className="min-h-11 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SANDBOX">Sandbox (test payments)</SelectItem>
                    <SelectItem value="LIVE">Live (real money)</SelectItem>
                  </SelectContent>
                </Select>
                {form.gatewayMode === "LIVE" && (
                  <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-800">
                    <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Live mode captures real payments. The server rejects this switch unless gateway keys are configured in the environment.
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="s-provider">Gateway provider</Label>
                <Input id="s-provider" value={form.gatewayProvider} onChange={(e) => set("gatewayProvider", e.target.value)} className="min-h-11" placeholder="RAZORPAY / FLEXIPAY / SANDBOX" />
              </div>
              <div className="flex items-start gap-2 rounded-xl bg-secondary p-3">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Payment gateway secret keys live in environment variables — never in this form.
                </p>
              </div>
            </Group>

            {/* Fees & tax */}
            <Group icon={Percent} title="Fees & tax" description="Platform commission and checkout fees (₹ inputs, stored in paise).">
              <div className="grid grid-cols-2 gap-3">
                <NumField id="s-commission" label="Commission" suffix="%" value={String(form.commissionPct)} onChange={(v) => set("commissionPct", Number(v))} min={0} max={50} help="On agency settlement, online bookings." />
                <NumField id="s-tax" label={`${form.taxLabel || "Tax"} rate`} suffix="%" value={String(form.taxPct)} onChange={(v) => set("taxPct", Number(v))} min={0} max={50} help="Applied on platform fee only." />
                <NumField id="s-platformfee" label="Platform fee" suffix="₹" value={String(form.platformFeePaise / 100)} onChange={(v) => set("platformFeePaise", Math.round(Number(v) * 100))} min={0} help="Convenience fee at online checkout." />
                <NumField id="s-bookingfee" label="Booking fee" suffix="₹" value={String(form.bookingFeePaise / 100)} onChange={(v) => set("bookingFeePaise", Math.round(Number(v) * 100))} min={0} help="Optional fee for pay-at-agency reservations." />
              </div>
              <div className="space-y-1">
                <Label htmlFor="s-taxlabel">Tax label</Label>
                <Input id="s-taxlabel" value={form.taxLabel} onChange={(e) => set("taxLabel", e.target.value)} className="min-h-11" placeholder="GST" />
              </div>
            </Group>

            {/* Operations */}
            <Group icon={Settings2} title="Operations" description="Settlement timing and cancellation policy.">
              <div className="grid grid-cols-2 gap-3">
                <NumField id="s-payout" label="Payout schedule" suffix="days" value={String(form.payoutScheduleDays)} onChange={(v) => set("payoutScheduleDays", Number(v))} min={0} help="Settlement release window after redemption." />
                <NumField id="s-cancel" label="Cancellation window" suffix="hrs" value={String(form.cancellationWindowHours)} onChange={(v) => set("cancellationWindowHours", Number(v))} min={0} help="Free cancellation before the visit." />
              </div>
            </Group>

            {/* Support */}
            <Group icon={LifeBuoy} title="Support" description="Shown in the site footer, tickets and help screens.">
              <div className="space-y-1">
                <Label htmlFor="s-email">Support email</Label>
                <Input id="s-email" type="email" value={form.supportEmail} onChange={(e) => set("supportEmail", e.target.value)} className="min-h-11" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="s-phone">Support phone</Label>
                <Input id="s-phone" type="tel" value={form.supportPhone} onChange={(e) => set("supportPhone", e.target.value)} className="min-h-11" />
              </div>
            </Group>

            {/* Moderation & automation */}
            <Group icon={ShieldCheck} title="Moderation & automation" description="Guardrails for marketplace quality.">
              <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
                <div>
                  <Label className="text-sm" htmlFor="s-moderation">Require offer moderation</Label>
                  <p className="text-xs text-muted-foreground">New agency offers need admin approval before going live.</p>
                </div>
                <Switch id="s-moderation" checked={form.requireOfferModeration} onCheckedChange={(v) => set("requireOfferModeration", v)} />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
                <div>
                  <Label className="text-sm" htmlFor="s-abandoned">Abandoned checkout reminders</Label>
                  <p className="text-xs text-muted-foreground">Nudge shoppers who stop mid-checkout (consent-based).</p>
                </div>
                <Switch id="s-abandoned" checked={form.abandonedCheckoutEnabled} onCheckedChange={(v) => set("abandonedCheckoutEnabled", v)} />
              </div>
            </Group>

            {/* Region */}
            <Group icon={Globe2} title="Region" description="Locale configuration for v1.">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="s-currency">Currency</Label>
                  <Input id="s-currency" value={form.currency} readOnly className="min-h-11 bg-muted/50" aria-describedby="s-currency-help" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="s-country">Country</Label>
                  <Input id="s-country" value={form.country} readOnly className="min-h-11 bg-muted/50" />
                </div>
              </div>
              <p id="s-currency-help" className="text-xs text-muted-foreground">v1: INR/India — multi-currency support arrives in a later release.</p>
            </Group>
          </div>
        </>
      )}
    </div>
  );
}
