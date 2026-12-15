"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { formatINR } from "@/lib/money";
import { Switch } from "@/components/ui/switch";
import { DataTable, fmtDate, useFetch } from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { TicketPercent, Plus } from "lucide-react";

// ─── Coupons: discount codes management ──────────────────────────────────────

interface CouponRow {
  id: string; code: string; type: string; value: number;
  maxDiscount: number | null; minAmount: number | null;
  appliesTo: string; description: string | null;
  validTo: string; usageLimit: number | null; usedCount: number;
  active: boolean; createdAt: string;
}

export default function AdminCoupons() {
  const { data, loading, error, reload } = useFetch<{ coupons: CouponRow[] }>("/api/admin/coupons");
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  // form state
  const [code, setCode] = React.useState("");
  const [type, setType] = React.useState<"PERCENT" | "FLAT">("PERCENT");
  const [value, setValue] = React.useState("");
  const [maxDiscount, setMaxDiscount] = React.useState("");
  const [minAmount, setMinAmount] = React.useState("");
  const [appliesTo, setAppliesTo] = React.useState("BOTH");
  const [description, setDescription] = React.useState("");
  const [validTo, setValidTo] = React.useState("");
  const [usageLimit, setUsageLimit] = React.useState("");

  const resetForm = () => {
    setCode(""); setType("PERCENT"); setValue(""); setMaxDiscount(""); setMinAmount("");
    setAppliesTo("BOTH"); setDescription(""); setValidTo(""); setUsageLimit("");
  };

  const validate = (): string | null => {
    const c = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,20}$/.test(c)) return "Coupon code must be 4–20 letters/numbers.";
    const v = Number(value);
    if (!Number.isFinite(v) || v <= 0) return "Enter a valid discount value.";
    if (type === "PERCENT" && v > 100) return "Percentage discount cannot exceed 100.";
    if (!validTo) return "Choose a validity date.";
    if (new Date(`${validTo}T23:59:59`) <= new Date()) return "Validity must be in the future.";
    if (usageLimit && Number(usageLimit) < 0) return "Usage limit cannot be negative.";
    return null;
  };

  const create = async () => {
    const vErr = validate();
    if (vErr) {
      toast.error(vErr);
      return;
    }
    setBusy(true);
    try {
      await api.post("/api/admin/coupons", {
        code: code.trim().toUpperCase(),
        type,
        value: Number(value),
        ...(type === "PERCENT" && maxDiscount ? { maxDiscount: Number(maxDiscount) } : {}),
        ...(minAmount ? { minAmount: Number(minAmount) } : {}),
        appliesTo,
        ...(description.trim() ? { description: description.trim() } : {}),
        validTo: new Date(`${validTo}T23:59:59`).toISOString(),
        ...(usageLimit ? { usageLimit: Number(usageLimit) } : {}),
      });
      toast.success(`Coupon ${code.trim().toUpperCase()} created and live.`);
      setOpen(false);
      resetForm();
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (c: CouponRow, active: boolean) => {
    try {
      await api.patch("/api/admin/coupons", { id: c.id, active });
      toast.success(active ? `Coupon ${c.code} activated.` : `Coupon ${c.code} deactivated.`);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const valueLabel = (c: CouponRow) => (c.type === "PERCENT" ? `${c.value}%` : formatINR(c.value));
  const expired = (c: CouponRow) => new Date(c.validTo).getTime() < Date.now();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="navy-heading text-lg sm:text-xl">Coupons</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Platform-wide discount codes applied at checkout.</p>
        </div>
        <Button className="min-h-11" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New coupon
        </Button>
      </div>

      <DataTable
        rows={data?.coupons ?? []}
        loading={loading}
        error={error}
        onRetry={reload}
        getRowKey={(c) => c.id}
        empty={{ icon: TicketPercent, title: "No coupons yet", body: "Create your first discount code to run promotions." }}
        cols={[
          {
            header: "Code",
            cell: (c) => (
              <div>
                <p className="font-mono text-sm font-bold tracking-wide text-foreground">{c.code}</p>
                {c.description && <p className="max-w-48 truncate text-xs text-muted-foreground">{c.description}</p>}
              </div>
            ),
          },
          {
            header: "Discount",
            cell: (c) => (
              <span className="whitespace-nowrap text-sm font-semibold text-primary">
                {valueLabel(c)}
                {c.type === "PERCENT" && c.maxDiscount ? <span className="ml-1 text-xs font-normal text-muted-foreground">max {formatINR(c.maxDiscount)}</span> : null}
              </span>
            ),
          },
          {
            header: "Applies to",
            cell: (c) => (
              <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium">
                {c.appliesTo === "BOTH" ? "Both routes" : c.appliesTo === "ONLINE" ? "Online" : "Pay at agency"}
              </span>
            ),
          },
          { header: "Min cart", cell: (c) => <span className="whitespace-nowrap text-sm">{c.minAmount ? formatINR(c.minAmount) : "—"}</span> },
          {
            header: "Valid to",
            cell: (c) => (
              <span className={`whitespace-nowrap text-xs ${expired(c) ? "text-red-600" : "text-muted-foreground"}`}>
                {fmtDate(c.validTo)}{expired(c) ? " · expired" : ""}
              </span>
            ),
          },
          { header: "Used", cell: (c) => <span className="text-sm">{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ""}</span> },
          {
            header: "Active",
            className: "text-right",
            cell: (c) => (
              <span onClick={(e) => e.stopPropagation()} className="inline-flex justify-end">
                <Switch checked={c.active} onCheckedChange={(v) => toggleActive(c, v)} aria-label={`Toggle coupon ${c.code}`} />
              </span>
            ),
          },
        ]}
        mobile={(c) => (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-sm font-bold tracking-wide text-foreground">{c.code}</p>
              <Switch checked={c.active} onCheckedChange={(v) => toggleActive(c, v)} aria-label={`Toggle coupon ${c.code}`} />
            </div>
            <p className="text-sm">
              <span className="font-semibold text-primary">{valueLabel(c)}</span>
              <span className="text-xs text-muted-foreground"> · {c.appliesTo === "BOTH" ? "both routes" : c.appliesTo === "ONLINE" ? "online" : "pay at agency"}</span>
              {c.minAmount ? <span className="text-xs text-muted-foreground"> · min {formatINR(c.minAmount)}</span> : null}
            </p>
            <p className={expired(c) ? "text-xs text-red-600" : "text-xs text-muted-foreground"}>
              Valid till {fmtDate(c.validTo)}{expired(c) ? " · expired" : ""} · used {c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ""}
            </p>
          </div>
        )}
      />

      {/* New coupon dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New coupon</DialogTitle>
            <DialogDescription>Discount codes are validated at checkout and audited on use.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-code">Code</Label>
                <Input id="c-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SAVE20" className="min-h-11 font-mono uppercase" maxLength={20} />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={type} onValueChange={(v) => setType(v as "PERCENT" | "FLAT")}>
                  <SelectTrigger className="min-h-11 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERCENT">Percent (%)</SelectItem>
                    <SelectItem value="FLAT">Flat (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-value">Discount value {type === "PERCENT" ? "(%)" : "(₹)"}</Label>
              <div className="relative">
                <Input id="c-value" type="number" min={0} step={type === "PERCENT" ? 1 : 0.01} value={value} onChange={(e) => setValue(e.target.value)} className="min-h-11 pr-9" placeholder={type === "PERCENT" ? "20" : "200"} />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{type === "PERCENT" ? "%" : "₹"}</span>
              </div>
            </div>
            {type === "PERCENT" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="c-max">Max discount (₹)</Label>
                  <Input id="c-max" type="number" min={0} value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} className="min-h-11" placeholder="500" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="c-min">Min cart (₹)</Label>
                  <Input id="c-min" type="number" min={0} value={minAmount} onChange={(e) => setMinAmount(e.target.value)} className="min-h-11" placeholder="1000" />
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Applies to</Label>
                <Select value={appliesTo} onValueChange={setAppliesTo}>
                  <SelectTrigger className="min-h-11 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BOTH">Both pay routes</SelectItem>
                    <SelectItem value="ONLINE">Online payments</SelectItem>
                    <SelectItem value="PAY_AT_AGENCY">Pay at agency</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-valid">Valid to</Label>
                <Input id="c-valid" type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} className="min-h-11" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-limit">Usage limit (optional)</Label>
              <Input id="c-limit" type="number" min={1} value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} className="min-h-11" placeholder="Unlimited" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-desc">Description (optional)</Label>
              <Textarea id="c-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Shown to customers at checkout" className="min-h-11" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={create} disabled={busy}>{busy ? "Creating…" : "Create coupon"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
