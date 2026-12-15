"use client";

import * as React from "react";
import { Download, LifeBuoy, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { BRAND } from "@/config/brand";
import { useApp } from "@/lib/client/store";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

// ─── Help & reports: topics, support form, CSV reports, contact card ─────────

const TOPICS: Array<{ value: string; question: string; answer: React.ReactNode }> = [
  {
    value: "approval",
    question: "How do I get my agency approved?",
    answer: (
      <>
        <p>Complete every section of your profile — business identity, location, contact details and about — then press “Submit for approval”.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Add at least one verification document so the review team can confirm your business.</li>
          <li>Keep your phone and email reachable — reviewers may call to confirm details.</li>
          <li>Most reviews complete within 2 business days. You'll be notified by email and in the portal.</li>
        </ul>
        <p className="mt-2">If the reviewer requests changes, you'll see the note at the top of this portal; update the highlighted fields and resubmit.</p>
      </>
    ),
  },
  {
    value: "compliant-offers",
    question: "Creating compliant offers",
    answer: (
      <>
        <p>Offers are reviewed before going live. To pass review first time:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>State exactly what's included and excluded — ambiguities cause counter disputes.</li>
          <li>Set a clear expiry date and add blackout dates (e.g. public holidays) where relevant.</li>
          <li>Never use curative or outcome promises such as “guaranteed cure”, “100% success” or “best treatment” — describe services factually.</li>
          <li>Price honestly: the discounted price must be a genuine reduction from your regular price.</li>
          <li>If capacity is limited, set a daily redemption cap so walk-ins aren't turned away.</li>
        </ul>
      </>
    ),
  },
  {
    value: "validate",
    question: "How do I validate a customer's voucher?",
    answer: (
      <>
        <p>Open “Validate voucher” from the portal menu and enter the customer's voucher code (MS-XXXX-XXXX) or booking reference (MSB-…).</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Check the customer's name and phone match what's shown.</li>
          <li>For pay-at-agency offers, collect the amount shown as “Collect from customer”.</li>
          <li>For online offers, the customer has already paid via MediSave — nothing to collect.</li>
          <li>Tick the confirmation checkbox and press “Mark as redeemed”. This cannot be undone.</li>
        </ol>
        <p className="mt-2">If a voucher shows as belonging to another agency, it cannot be redeemed at your counter.</p>
      </>
    ),
  },
  {
    value: "payouts",
    question: "How do payouts work?",
    answer: (
      <>
        <p>Online bookings settle after the voucher is redeemed. The settlement amount is the price the customer paid minus the platform commission.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Redeemed bookings appear in “Pending settlements” on the Payouts page.</li>
          <li>MediSave releases payouts on the configured schedule — each release becomes a payout entry with a reference and payment record.</li>
          <li>Keep your bank details in your profile up to date to avoid delays.</li>
        </ul>
      </>
    ),
  },
  {
    value: "no-show",
    question: "What should I do when a customer doesn't show up?",
    answer: (
      <>
        <p>Wait past the appointment window, then mark the booking as “No-show” from the Bookings page.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>No-show voids the voucher so it can't be redeemed later.</li>
          <li>For online bookings, refunds are handled by MediSave according to the cancellation policy.</li>
          <li>Please use no-show only after genuinely waiting — frequent incorrect flags are reviewed.</li>
        </ul>
      </>
    ),
  },
];

export default function HelpSection() {
  const { user } = useApp();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [sentRef, setSentRef] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (user) {
      setName((n) => n || user.name);
      setEmail((e) => e || user.email);
    }
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post<{ ticketNo: string }>("/api/public/leads", {
        kind: "SUPPORT",
        category: "PARTNER",
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim() || "Partner support request",
        message: message.trim(),
      });
      setSentRef(res.ticketNo);
      setMessage("");
      setSubject("");
      toast.success("Request received", { description: `Reference ${res.ticketNo} — our team replies within 24–48 hours.` });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send your request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="navy-heading text-xl sm:text-2xl">Help & reports</h2>
        <p className="mt-1 text-sm text-muted-foreground">Answers to common partner questions, plus reports and support.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          {/* Topics accordion */}
          <section aria-label="Help topics" className="card-soft p-4 sm:p-5">
            <Accordion type="single" collapsible className="w-full">
              {TOPICS.map((t) => (
                <AccordionItem key={t.value} value={t.value}>
                  <AccordionTrigger className="text-left text-sm font-semibold text-foreground sm:text-base">{t.question}</AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{t.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>

          {/* Reports */}
          <section aria-label="Reports" className="card-soft p-4 sm:p-5">
            <h3 className="text-base font-semibold text-foreground sm:text-lg">Reports</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Download your data as CSV for accounting or reconciliation.</p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <a
                href="/api/partner/reports?type=bookings"
                download
                className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition hover:bg-accent"
              >
                <Download className="h-4 w-4" aria-hidden /> Bookings CSV
              </a>
              <a
                href="/api/partner/reports?type=payouts"
                download
                className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition hover:bg-accent"
              >
                <Download className="h-4 w-4" aria-hidden /> Payouts CSV
              </a>
            </div>
          </section>
        </div>

        <div className="space-y-5 lg:col-span-2">
          {/* Support form */}
          <section aria-label="Contact support" className="card-soft p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-primary" aria-hidden />
              <h3 className="text-base font-semibold text-foreground sm:text-lg">Contact partner support</h3>
            </div>
            {sentRef && (
              <p className="mt-3 rounded-xl bg-success-soft px-3.5 py-2.5 text-sm text-success" role="status">
                Request logged as <span className="font-semibold">{sentRef}</span>. We'll reply on your email within 24–48 hours.
              </p>
            )}
            <form onSubmit={submit} className="mt-3 space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="help-name">Your name</Label>
                <Input id="help-name" value={name} onChange={(e) => setName(e.target.value)} required className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="help-email">Email</Label>
                <Input id="help-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="help-subject">Subject</Label>
                <Input id="help-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Question about payout schedule" className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="help-message">Message</Label>
                <Textarea
                  id="help-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  required
                  placeholder="Describe your question or issue — include booking references where relevant."
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden />
                {busy ? "Sending…" : "Send request"}
              </button>
            </form>
          </section>

          {/* Contact card */}
          <section aria-label="Platform contact" className="card-soft p-4 sm:p-5">
            <h3 className="text-base font-semibold text-foreground sm:text-lg">Reach us directly</h3>
            <a
              href={`mailto:${BRAND.supportEmail}`}
              className="mt-3 flex items-center gap-3 rounded-xl bg-secondary px-3.5 py-3 transition hover:bg-accent"
            >
              <Mail className="h-4.5 w-4.5 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="block text-xs text-muted-foreground">Platform support</span>
                <span className="block text-sm font-semibold text-foreground">{BRAND.supportEmail}</span>
              </span>
            </a>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Support hours: Monday to Saturday, 10:00–18:00 IST. For booking emergencies, include the booking reference in your subject line.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
