"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { useApp } from "@/lib/client/store";
import { useFetch } from "./admin-shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, RatingStars } from "@/components/shared/bits";
import { Pencil, Save, FileText, HelpCircle, Quote, MapPin, Globe, Loader2 } from "lucide-react";

// ─── CMS content: blocks, FAQs, testimonials, city landings ──────────────────

interface BlockRow { id: string; key: string; title: string | null; bodyJson: string; active: boolean; updatedAt: string }
interface FaqRow { id: string; question: string; answer: string; audience: string; active: boolean }
interface TestimonialRow { id: string; name: string; role: string | null; city: string | null; quote: string; rating: number; isPlaceholder: boolean; active: boolean }
interface LandingRow { id: string; slug: string; headline: string; subtext: string | null; metaTitle: string | null; metaDescription: string | null; active: boolean; city: { name: string } }

interface ContentData { blocks: BlockRow[]; faqs: FaqRow[]; testimonials: TestimonialRow[]; landings: LandingRow[] }

const KNOWN_BLOCKS = ["hero", "how_it_works", "trust_strip", "partner_banner"];
const TRUST_ICONS = ["shield-check", "file-text", "lock", "wallet", "landmark"];

export default function AdminContent() {
  const { data, loading, error, reload } = useFetch<ContentData>("/api/admin/content");

  return (
    <div className="space-y-5">
      <div>
        <h2 className="navy-heading text-lg sm:text-xl">CMS content</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Edit homepage blocks, FAQs, testimonials and city landing pages — changes go live instantly.</p>
      </div>

      {error ? (
        <ErrorState body={error} onRetry={reload} />
      ) : (
        <Tabs defaultValue="blocks">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
            <TabsTrigger value="blocks" className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <FileText className="mr-1 h-3.5 w-3.5" /> Homepage blocks
            </TabsTrigger>
            <TabsTrigger value="faqs" className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <HelpCircle className="mr-1 h-3.5 w-3.5" /> FAQs
            </TabsTrigger>
            <TabsTrigger value="testimonials" className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Quote className="mr-1 h-3.5 w-3.5" /> Testimonials
            </TabsTrigger>
            <TabsTrigger value="landings" className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <MapPin className="mr-1 h-3.5 w-3.5" /> City landings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="blocks" className="mt-4">
            {loading ? (
              <div className="space-y-4">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-48 w-full rounded-2xl" />)}</div>
            ) : (
              <div className="grid items-start gap-4 xl:grid-cols-2">
                {(data?.blocks ?? []).map((b) =>
                  KNOWN_BLOCKS.includes(b.key) ? <BlockEditor key={b.id} block={b} onSaved={reload} /> : <RawBlockEditor key={b.id} block={b} onSaved={reload} />
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="faqs" className="mt-4">
            {loading ? <Skeleton className="h-48 w-full rounded-2xl" /> : <FaqList faqs={data?.faqs ?? []} onSaved={reload} />}
          </TabsContent>

          <TabsContent value="testimonials" className="mt-4">
            {loading ? <Skeleton className="h-48 w-full rounded-2xl" /> : <TestimonialList testimonials={data?.testimonials ?? []} onSaved={reload} />}
          </TabsContent>

          <TabsContent value="landings" className="mt-4">
            {loading ? <Skeleton className="h-48 w-full rounded-2xl" /> : <LandingList landings={data?.landings ?? []} onSaved={reload} />}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

// ─── Shared save helper ──────────────────────────────────────────────────────

function useContentSave(onSaved: () => void) {
  const { refreshBoot } = useApp();
  return React.useCallback(
    async (payload: Record<string, unknown>, busySetter?: (v: boolean) => void) => {
      busySetter?.(true);
      try {
        await api.put("/api/admin/content", payload);
        toast.success("Content updated — live instantly");
        refreshBoot().catch(() => null);
        onSaved();
        return true;
      } catch (e) {
        toast.error((e as Error).message);
        return false;
      } finally {
        busySetter?.(false);
      }
    },
    [onSaved, refreshBoot]
  );
}

// ─── Structured block editors ────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function str(v: unknown, fb = ""): string {
  return typeof v === "string" ? v : fb;
}
function arr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function BlockEditor({ block, onSaved }: { block: BlockRow; onSaved: () => void }) {
  const save = useContentSave(onSaved);
  const [busy, setBusy] = React.useState(false);
  const parsed = React.useMemo(() => {
    try {
      return JSON.parse(block.bodyJson) as Record<string, unknown>;
    } catch {
      return {} as Record<string, unknown>;
    }
  }, [block.bodyJson]);

  const [draft, setDraft] = React.useState<Record<string, unknown>>(parsed);
  React.useEffect(() => setDraft(parsed), [parsed]);

  const set = (k: string, v: unknown) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <div className="card-soft p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{block.title ?? block.key}</h3>
          <p className="text-xs text-muted-foreground"><code className="rounded bg-muted px-1">{block.key}</code> · updated {new Date(block.updatedAt).toLocaleDateString("en-IN")}</p>
        </div>
        <Button size="sm" className="min-h-11" disabled={busy} onClick={() => save({ type: "BLOCK", key: block.key, title: block.title, body: draft }, setBusy)}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
        </Button>
      </div>

      {block.key === "hero" && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Field label="Badge"><Input className="min-h-10" value={str(draft.badge)} onChange={(e) => set("badge", e.target.value)} /></Field>
          <Field label="CTA label"><Input className="min-h-10" value={str(draft.cta)} onChange={(e) => set("cta", e.target.value)} /></Field>
          <Field label="Headline"><Input className="min-h-10 sm:col-span-2" value={str(draft.headline)} onChange={(e) => set("headline", e.target.value)} /></Field>
          <Field label="Sub text"><Textarea rows={2} value={str(draft.sub)} onChange={(e) => set("sub", e.target.value)} /></Field>
          <Field label="Search placeholder"><Input className="min-h-10" value={str(draft.searchPlaceholder)} onChange={(e) => set("searchPlaceholder", e.target.value)} /></Field>
        </div>
      )}

      {block.key === "how_it_works" && (
        <div className="space-y-3">
          {arr<{ title: unknown; body: unknown }>(draft.steps).slice(0, 3).map((s, i) => (
            <div key={i} className="grid gap-2 rounded-xl bg-secondary p-3 sm:grid-cols-2">
              <Field label={`Step ${i + 1} title`}>
                <Input className="min-h-10" value={str(s.title)}
                  onChange={(e) => set("steps", arr<{ title: string; body: string }>(draft.steps).map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              </Field>
              <Field label={`Step ${i + 1} body`}>
                <Textarea rows={2} value={str(s.body)}
                  onChange={(e) => set("steps", arr<{ title: string; body: string }>(draft.steps).map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} />
              </Field>
            </div>
          ))}
        </div>
      )}

      {block.key === "trust_strip" && (
        <div className="space-y-3">
          {arr<{ icon: unknown; title: unknown; body: unknown }>(draft.items).slice(0, 4).map((it, i) => (
            <div key={i} className="grid gap-2 rounded-xl bg-secondary p-3 sm:grid-cols-[9rem_1fr_2fr]">
              <Field label={`Item ${i + 1} icon`}>
                <Select value={str(it.icon, TRUST_ICONS[0])} onValueChange={(v) => set("items", arr<{ icon: string; title: string; body: string }>(draft.items).map((x, j) => (j === i ? { ...x, icon: v } : x)))}>
                  <SelectTrigger className="min-h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TRUST_ICONS.map((ic) => <SelectItem key={ic} value={ic}>{ic}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Title">
                <Input className="min-h-10" value={str(it.title)}
                  onChange={(e) => set("items", arr<{ icon: string; title: string; body: string }>(draft.items).map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              </Field>
              <Field label="Body">
                <Textarea rows={2} value={str(it.body)}
                  onChange={(e) => set("items", arr<{ icon: string; title: string; body: string }>(draft.items).map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} />
              </Field>
            </div>
          ))}
        </div>
      )}

      {block.key === "partner_banner" && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Field label="Headline"><Input className="min-h-10 sm:col-span-2" value={str(draft.headline)} onChange={(e) => set("headline", e.target.value)} /></Field>
          <Field label="Sub text"><Textarea rows={2} value={str(draft.sub)} onChange={(e) => set("sub", e.target.value)} /></Field>
          <Field label="CTA label"><Input className="min-h-10" value={str(draft.cta)} onChange={(e) => set("cta", e.target.value)} /></Field>
        </div>
      )}
    </div>
  );
}

function RawBlockEditor({ block, onSaved }: { block: BlockRow; onSaved: () => void }) {
  const save = useContentSave(onSaved);
  const [busy, setBusy] = React.useState(false);
  const [raw, setRaw] = React.useState(block.bodyJson);
  React.useEffect(() => setRaw(block.bodyJson), [block.bodyJson]);

  return (
    <div className="card-soft p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground"><code className="rounded bg-muted px-1">{block.key}</code> <span className="text-muted-foreground">(raw JSON)</span></h3>
        <Button size="sm" className="min-h-11" disabled={busy} onClick={() => {
          try {
            const body = JSON.parse(raw);
            save({ type: "BLOCK", key: block.key, title: block.title, body }, setBusy);
          } catch {
            toast.error("Invalid JSON — fix the syntax before saving.");
          }
        }}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
        </Button>
      </div>
      <Textarea rows={5} value={raw} onChange={(e) => setRaw(e.target.value)} className="font-mono text-xs" aria-label={`Raw JSON for ${block.key}`} />
    </div>
  );
}

// ─── FAQs ────────────────────────────────────────────────────────────────────

function FaqList({ faqs, onSaved }: { faqs: FaqRow[]; onSaved: () => void }) {
  const save = useContentSave(onSaved);
  const [editing, setEditing] = React.useState<FaqRow | null>(null);
  const [draft, setDraft] = React.useState({ question: "", answer: "", active: true });
  const [busy, setBusy] = React.useState(false);

  const open = (f: FaqRow) => {
    setEditing(f);
    setDraft({ question: f.question, answer: f.answer, active: f.active });
  };

  return (
    <div className="space-y-2">
      {faqs.map((f) => (
        <div key={f.id} className="card-soft flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-foreground">{f.question}</p>
              <Badge variant="outline" className="text-xs uppercase tracking-wide">{f.audience}</Badge>
            </div>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{f.answer}</p>
          </div>
          <Switch checked={f.active} onCheckedChange={(v) => save({ type: "FAQ", id: f.id, active: v })} aria-label={`Toggle FAQ ${f.question}`} />
          <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label={`Edit FAQ ${f.question}`} onClick={() => open(f)}>
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      ))}
      {!faqs.length && <p className="py-8 text-center text-sm text-muted-foreground">No FAQs yet.</p>}

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit FAQ</DialogTitle>
            <DialogDescription>Questions marked Customer appear on the public site; Partner ones in the partner portal.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Question"><Input className="min-h-10" value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} /></Field>
            <Field label="Answer"><Textarea rows={4} value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} /></Field>
            <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
              <Label className="text-sm">Visible on site</Label>
              <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button disabled={busy} onClick={async () => {
              if (!draft.question.trim() || !draft.answer.trim()) { toast.error("Question and answer are required."); return; }
              const ok = await save({ type: "FAQ", id: editing!.id, question: draft.question.trim(), answer: draft.answer.trim(), active: draft.active }, setBusy);
              if (ok) setEditing(null);
            }}>
              {busy ? "Saving…" : "Save FAQ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Testimonials ────────────────────────────────────────────────────────────

function TestimonialList({ testimonials, onSaved }: { testimonials: TestimonialRow[]; onSaved: () => void }) {
  const save = useContentSave(onSaved);
  const [editing, setEditing] = React.useState<TestimonialRow | null>(null);
  const [draft, setDraft] = React.useState({ name: "", quote: "", isPlaceholder: true, active: true });
  const [busy, setBusy] = React.useState(false);

  return (
    <div className="grid items-start gap-3 xl:grid-cols-2">
      {testimonials.map((t) => (
        <div key={t.id} className="card-soft flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-foreground">{t.name}</p>
              <span className="text-xs text-muted-foreground">{[t.role, t.city].filter(Boolean).join(" · ")}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", t.isPlaceholder ? "bg-amber-50 text-amber-700" : "bg-success-soft text-success")}>
                {t.isPlaceholder ? "Placeholder" : "Real"}
              </span>
            </div>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">“{t.quote}”</p>
            <div className="mt-1"><RatingStars value={t.rating} /></div>
          </div>
          <Switch checked={t.active} onCheckedChange={(v) => save({ type: "TESTIMONIAL", id: t.id, active: v })} aria-label={`Toggle testimonial ${t.name}`} />
          <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label={`Edit testimonial ${t.name}`} onClick={() => { setEditing(t); setDraft({ name: t.name, quote: t.quote, isPlaceholder: t.isPlaceholder, active: t.active }); }}>
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      ))}
      {!testimonials.length && <p className="py-8 text-center text-sm text-muted-foreground xl:col-span-2">No testimonials yet.</p>}

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit testimonial</DialogTitle>
            <DialogDescription>Placeholder quotes should be replaced with real customer feedback before launch.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Name"><Input className="min-h-10" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
            <Field label="Quote"><Textarea rows={3} value={draft.quote} onChange={(e) => setDraft({ ...draft, quote: e.target.value })} /></Field>
            <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
              <div>
                <Label className="text-sm">Mark as real</Label>
                <p className="text-xs text-muted-foreground">Turn off while the quote is still demo content.</p>
              </div>
              <Switch checked={!draft.isPlaceholder} onCheckedChange={(v) => setDraft({ ...draft, isPlaceholder: !v })} aria-label="Mark as real" />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
              <Label className="text-sm">Visible on site</Label>
              <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button disabled={busy} onClick={async () => {
              if (!draft.name.trim() || !draft.quote.trim()) { toast.error("Name and quote are required."); return; }
              const ok = await save({ type: "TESTIMONIAL", id: editing!.id, name: draft.name.trim(), quote: draft.quote.trim(), isPlaceholder: draft.isPlaceholder, active: draft.active }, setBusy);
              if (ok) setEditing(null);
            }}>
              {busy ? "Saving…" : "Save testimonial"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── City landings ───────────────────────────────────────────────────────────

function LandingList({ landings, onSaved }: { landings: LandingRow[]; onSaved: () => void }) {
  const save = useContentSave(onSaved);
  const [editing, setEditing] = React.useState<LandingRow | null>(null);
  const [draft, setDraft] = React.useState({ headline: "", subtext: "", metaTitle: "", metaDescription: "", active: true });
  const [busy, setBusy] = React.useState(false);

  return (
    <div className="space-y-2">
      {landings.map((l) => (
        <div key={l.id} className="card-soft flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground"><Globe className="h-3 w-3" /> /{l.slug}</span>
              <Badge variant="outline" className="text-xs">{l.city?.name ?? "—"}</Badge>
            </div>
            <p className="mt-0.5 font-medium text-foreground">{l.headline}</p>
            {l.metaTitle && <p className="truncate text-xs text-muted-foreground">Meta: {l.metaTitle}</p>}
          </div>
          <Switch checked={l.active} onCheckedChange={(v) => save({ type: "LANDING", id: l.id, active: v })} aria-label={`Toggle landing ${l.slug}`} />
          <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label={`Edit landing ${l.slug}`} onClick={() => { setEditing(l); setDraft({ headline: l.headline, subtext: l.subtext ?? "", metaTitle: l.metaTitle ?? "", metaDescription: l.metaDescription ?? "", active: l.active }); }}>
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      ))}
      {!landings.length && <p className="py-8 text-center text-sm text-muted-foreground">No city landings yet.</p>}

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit landing — {editing?.city?.name}</DialogTitle>
            <DialogDescription><code className="rounded bg-muted px-1">{editing?.slug}</code></DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Headline"><Input className="min-h-10" value={draft.headline} onChange={(e) => setDraft({ ...draft, headline: e.target.value })} /></Field>
            <Field label="Sub text"><Textarea rows={2} value={draft.subtext} onChange={(e) => setDraft({ ...draft, subtext: e.target.value })} /></Field>
            <Field label="Meta title (SEO)"><Input className="min-h-10" value={draft.metaTitle} onChange={(e) => setDraft({ ...draft, metaTitle: e.target.value })} /></Field>
            <Field label="Meta description (SEO)"><Textarea rows={2} value={draft.metaDescription} onChange={(e) => setDraft({ ...draft, metaDescription: e.target.value })} /></Field>
            <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
              <Label className="text-sm">Page live</Label>
              <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button disabled={busy} onClick={async () => {
              if (!draft.headline.trim()) { toast.error("Headline is required."); return; }
              const ok = await save({
                type: "LANDING", id: editing!.id,
                headline: draft.headline.trim(),
                subtext: draft.subtext.trim(),
                metaTitle: draft.metaTitle.trim(),
                metaDescription: draft.metaDescription.trim(),
                active: draft.active,
              }, setBusy);
              if (ok) setEditing(null);
            }}>
              {busy ? "Saving…" : "Save landing"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
