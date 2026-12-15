"use client";

import * as React from "react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { useFetch, fmtDateTime, relTime } from "./admin-shared";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, StatusBadge } from "@/components/shared/bits";
import { LifeBuoy, Mail, Phone, Reply, Loader2, CalendarCheck } from "lucide-react";

// ─── Support tickets: triage and reply ───────────────────────────────────────

interface TicketRow {
  id: string; ticketNo: string; kind: string; name: string; email: string; phone: string;
  subject: string; category: string; message: string; status: string; priority: string;
  bookingRef: string | null; reply: string | null; repliedAt: string | null; createdAt: string;
}

const TABS = [
  { key: "OPEN", label: "Open" },
  { key: "IN_PROGRESS", label: "In progress" },
  { key: "RESOLVED", label: "Resolved" },
  { key: "CLOSED", label: "Closed" },
] as const;

export default function AdminTickets() {
  const { data, loading, error, reload } = useFetch<{ tickets: TicketRow[] }>("/api/admin/tickets");
  const [tab, setTab] = React.useState<string>("OPEN");
  const [replying, setReplying] = React.useState<TicketRow | null>(null);
  const [reply, setReply] = React.useState("");
  const [status, setStatus] = React.useState("IN_PROGRESS");
  const [busy, setBusy] = React.useState(false);

  const tickets = data?.tickets ?? [];
  const counts = React.useMemo(() => {
    const c: Record<string, number> = { ALL: tickets.length };
    for (const t of tickets) c[t.status] = (c[t.status] ?? 0) + 1;
    return c;
  }, [tickets]);
  const filtered = tab === "ALL" ? tickets : tickets.filter((t) => t.status === tab);

  const sendReply = async () => {
    if (!replying) return;
    setBusy(true);
    try {
      await api.patch("/api/admin/tickets", {
        id: replying.id,
        ...(reply.trim() ? { reply: reply.trim() } : {}),
        ...(status ? { status } : {}),
      });
      toast.success(`Ticket ${replying.ticketNo} updated — the customer has been notified.`);
      setReplying(null);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="navy-heading text-lg sm:text-xl">Support tickets</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Customer and partner queries raised through the contact forms.</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          {TABS.map((t) => (
            <TabsTrigger
              key={t.key}
              value={t.key}
              className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {t.label}
              <span className={cn("ml-1.5 rounded-full px-1.5 text-xs font-bold", tab === t.key ? "bg-primary-foreground/20" : "bg-secondary")}>
                {counts[t.key] ?? 0}
              </span>
            </TabsTrigger>
          ))}
          <TabsTrigger value="ALL" className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            All <span className={cn("ml-1.5 rounded-full px-1.5 text-xs font-bold", tab === "ALL" ? "bg-primary-foreground/20" : "bg-secondary")}>{counts.ALL ?? 0}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {error ? (
        <ErrorState body={error} onRetry={reload} />
      ) : loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={LifeBuoy} title={tab === "OPEN" ? "Inbox zero" : "No tickets here"} body={tab === "OPEN" ? "No open support tickets — nicely done." : "Tickets in this state will appear here."} />
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <article key={t.id} className="card-soft p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">{t.ticketNo}</span>
                    <span className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wide",
                      t.kind === "PARTNER_LEAD" ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground"
                    )}>
                      {t.kind === "PARTNER_LEAD" ? "Partner lead" : "Support"}
                    </span>
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium uppercase text-muted-foreground">{t.category}</span>
                    {t.priority && t.priority !== "NORMAL" && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">{t.priority}</span>
                    )}
                  </div>
                  <h3 className="mt-1 font-semibold text-foreground">{t.subject}</h3>
                  <p className="text-xs text-muted-foreground">
                    From {t.name} · {t.email}{t.phone ? ` · ${t.phone}` : ""} · {fmtDateTime(t.createdAt)} ({relTime(t.createdAt)})
                  </p>
                </div>
                <StatusBadge status={t.status} />
              </div>

              <p className="mt-3 whitespace-pre-wrap rounded-xl bg-secondary p-3 text-sm leading-relaxed text-foreground">{t.message}</p>

              {t.bookingRef && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                  <CalendarCheck className="h-3 w-3" /> Related booking: <span className="font-mono">{t.bookingRef}</span>
                </p>
              )}

              {t.reply && (
                <div className="mt-3 rounded-xl border border-border/70 bg-background p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reply sent {t.repliedAt ? `· ${fmtDateTime(t.repliedAt)}` : ""}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{t.reply}</p>
                </div>
              )}

              <div className="mt-3 flex justify-end">
                <Button
                  className="min-h-11"
                  onClick={() => { setReplying(t); setReply(t.reply ?? ""); setStatus(t.status === "OPEN" ? "IN_PROGRESS" : t.status); }}
                >
                  <Reply className="h-4 w-4" /> {t.reply ? "Update reply" : "Reply"}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Reply dialog */}
      <Dialog open={!!replying} onOpenChange={(v) => !v && setReplying(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Reply — {replying?.ticketNo}</DialogTitle>
            <DialogDescription>{replying?.subject}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="ticket-reply">Reply (sent to {replying?.email})</Label>
              <Textarea id="ticket-reply" rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a helpful, honest response…" className="min-h-11" />
            </div>
            <div className="space-y-1.5">
              <Label>Set status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="min-h-11 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="OPEN">Open</SelectItem>
                  <SelectItem value="IN_PROGRESS">In progress</SelectItem>
                  <SelectItem value="RESOLVED">Resolved</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReplying(null)} disabled={busy}>Cancel</Button>
            <Button onClick={sendReply} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} {busy ? "Sending…" : "Send & update"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
