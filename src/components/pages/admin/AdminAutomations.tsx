"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { MetaChips, fmtDateTime, parseJsonSafe, useFetch, relTime } from "./admin-shared";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { EmptyState, ErrorState } from "@/components/shared/bits";
import { Zap, Mail, MessageSquare, MessageCircle, ShoppingCart, Info } from "lucide-react";

// ─── Automations: workflow runs, message log, abandoned checkouts ────────────

interface RunRow { id: string; workflow: string; status: string; entityRef: string | null; channelsJson: string | null; payloadJson: string | null; createdAt: string }
interface MessageRow { id: string; channel: string; to: string; template: string; subject: string | null; body: string; status: string; provider: string | null; createdAt: string }
interface AbandonedRow {
  id: string; offerId: string; name: string | null; email: string | null; phone: string | null;
  stepReached: number; consent: boolean; reminderSentAt: string | null; createdAt: string;
  offer: { title: string } | null;
}

const CHANNEL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  EMAIL: Mail, SMS: MessageSquare, WHATSAPP: MessageCircle, IN_APP: Zap,
};

const WORKFLOW_LABELS: Record<string, string> = {
  SIGNUP_WELCOME: "Signup welcome",
  AGENCY_APPLICATION: "Agency application",
  AGENCY_STATUS: "Agency status",
  BOOKING_ONLINE: "Booking (online)",
  BOOKING_PAY_AT_AGENCY: "Booking (pay at agency)",
  VOUCHER_REMINDER: "Voucher reminder",
  VOUCHER_REDEEMED: "Voucher redeemed",
  BOOKING_CANCELLED: "Booking cancelled",
  REFUND: "Refund",
  PAYOUT_REMINDER: "Payout reminder",
  PAYOUT_CREATED: "Payout created",
  PAYOUT_PAID: "Payout paid",
  ABANDONED_CHECKOUT: "Abandoned checkout",
};

function SimulatedChip() {
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-help rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">SIMULATED</span>
        </TooltipTrigger>
        <TooltipContent className="text-xs"><p>Connect a real provider to send</p></TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    SENT: "bg-success-soft text-success",
    SIMULATED: "bg-amber-50 text-amber-700",
    SKIPPED: "bg-gray-100 text-gray-500",
    FAILED: "bg-red-50 text-red-600",
  };
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", map[status] ?? "bg-muted text-muted-foreground")}>
      {status}
    </span>
  );
}

export default function AdminAutomations() {
  const { data, loading, error, reload } = useFetch<{ runs: RunRow[]; messages: MessageRow[]; abandoned: AbandonedRow[] }>("/api/admin/automations");

  return (
    <div className="space-y-5">
      <div>
        <h2 className="navy-heading text-lg sm:text-xl">Automations</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Lifecycle messaging the platform runs on your behalf.</p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-accent bg-accent/60 p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-sm leading-relaxed text-accent-foreground">
          Email / SMS / WhatsApp sends are simulated until a provider is configured. Voucher-expiry and payout reminders run via
          <code className="mx-1 rounded bg-background px-1.5 py-0.5 text-xs">/api/cron</code> or the “Run due automations now” button on Overview.
        </p>
      </div>

      {error ? (
        <ErrorState body={error} onRetry={reload} />
      ) : (
        <Tabs defaultValue="runs">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
            <TabsTrigger value="runs" className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Zap className="mr-1 h-3.5 w-3.5" /> Workflow runs
            </TabsTrigger>
            <TabsTrigger value="messages" className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Mail className="mr-1 h-3.5 w-3.5" /> Message log
            </TabsTrigger>
            <TabsTrigger value="abandoned" className="min-h-11 rounded-full border border-border bg-card px-3.5 data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <ShoppingCart className="mr-1 h-3.5 w-3.5" /> Abandoned checkouts
            </TabsTrigger>
          </TabsList>

          {/* Workflow runs */}
          <TabsContent value="runs" className="mt-4">
            {loading ? (
              <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}</div>
            ) : !(data?.runs ?? []).length ? (
              <EmptyState icon={Zap} title="No automation runs yet" body="Runs appear here as customers book, redeem and as scheduled reminders fire." />
            ) : (
              <div className="card-soft divide-y divide-border/60 overflow-hidden">
                {data!.runs.map((r) => {
                  const channels = parseJsonSafe<string[]>(r.channelsJson) ?? [];
                  return (
                    <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 p-3.5">
                      <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
                        {WORKFLOW_LABELS[r.workflow] ?? r.workflow.replaceAll("_", " ")}
                      </span>
                      <StatusChip status={r.status} />
                      {r.entityRef && <span className="font-mono text-xs text-muted-foreground">{r.entityRef}</span>}
                      <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                        {channels.map((c) => {
                          const Icon = CHANNEL_ICONS[c] ?? Mail;
                          return <span key={c} className="inline-flex items-center gap-0.5 rounded-md bg-secondary px-1.5 py-0.5"><Icon className="h-3 w-3" /> {c}</span>;
                        })}
                        <span title={fmtDateTime(r.createdAt)}>{relTime(r.createdAt)}</span>
                      </span>
                      <MetaChips meta={parseJsonSafe(r.payloadJson)} max={4} />
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Message log */}
          <TabsContent value="messages" className="mt-4">
            {loading ? (
              <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}</div>
            ) : !(data?.messages ?? []).length ? (
              <EmptyState icon={Mail} title="No messages yet" body="Outbound email / SMS / WhatsApp messages are logged here." />
            ) : (
              <div className="card-soft divide-y divide-border/60 overflow-hidden">
                {data!.messages.map((m) => {
                  const Icon = CHANNEL_ICONS[m.channel] ?? Mail;
                  return (
                    <div key={m.id} className="p-3.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent">
                          <Icon className="h-4 w-4 text-primary" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{m.subject ?? m.template}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {m.channel} → {m.to} · template <code className="rounded bg-muted px-1">{m.template}</code>{m.provider ? ` · ${m.provider}` : ""}
                          </p>
                        </div>
                        <SimulatedChip />
                        <span className="text-xs text-muted-foreground">{relTime(m.createdAt)}</span>
                      </div>
                      <p className="mt-2 line-clamp-2 rounded-lg bg-secondary px-2.5 py-1.5 text-xs leading-relaxed text-muted-foreground">{m.body}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Abandoned checkouts */}
          <TabsContent value="abandoned" className="mt-4">
            {loading ? (
              <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}</div>
            ) : !(data?.abandoned ?? []).length ? (
              <EmptyState icon={ShoppingCart} title="No abandoned checkouts" body="When someone stops mid-checkout with consent captured, they show up here for a gentle reminder." />
            ) : (
              <div className="card-soft divide-y divide-border/60 overflow-hidden">
                {data!.abandoned.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 p-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{a.name ?? "Unnamed visitor"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[a.email, a.phone].filter(Boolean).join(" · ") || "no contact"} · {a.offer?.title ?? "Offer removed"}
                      </p>
                    </div>
                    <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium">Step {a.stepReached}/3</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", a.consent ? "bg-success-soft text-success" : "bg-gray-100 text-gray-500")}>
                      {a.consent ? "Consent yes" : "Consent no"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {a.reminderSentAt ? `Reminder sent ${relTime(a.reminderSentAt)}` : `Abandoned ${relTime(a.createdAt)}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
