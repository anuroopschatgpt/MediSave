"use client";

import * as React from "react";
import {
  Mail, Phone, Clock, TriangleAlert, CalendarCheck2, Wallet, Building2,
  CheckCircle2, Home, LifeBuoy, ChevronRight, FileText,
} from "lucide-react";
import { toast } from "sonner";
import { navigate } from "@/lib/client/router";
import { api } from "@/lib/client/api";
import { useApp } from "@/lib/client/store";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { useDocTitle } from "./helpers";

// ─── LegalPage — about / contact / terms / privacy / refund / partner-terms / disclaimer / help ──

const DOCS = ["about", "contact", "terms", "privacy", "refund", "partner-terms", "disclaimer", "help"] as const;
type Doc = (typeof DOCS)[number];

const DOC_META: Record<Doc, { title: string; sub: string }> = {
  about: { title: "About MediSave", sub: "What we do, how the platform works, and who does what." },
  contact: { title: "Contact & support", sub: "Reach the MediSave team — we usually reply within 24–48 hours." },
  terms: { title: "Terms of Use", sub: "The rules that govern your use of the MediSave platform." },
  privacy: { title: "Privacy Policy", sub: "What data we collect, why, and the choices you have." },
  refund: { title: "Cancellation & Refund Policy", sub: "How cancellations, refunds and pay-at-agency bookings work." },
  "partner-terms": { title: "Partner (Agency) Terms", sub: "Obligations, commission and settlements for healthcare partners." },
  disclaimer: { title: "Medical Disclaimer", sub: "Please read this carefully before using MediSave." },
  help: { title: "Help Center", sub: "Answers to common questions and ways to reach us." },
};

export default function LegalPage({ doc }: { doc: string }) {
  const { boot } = useApp();
  const known = (DOCS as readonly string[]).includes(doc);
  const meta = known ? DOC_META[doc as Doc] : null;
  useDocTitle(meta ? `${meta.title} | ${BRAND.name}` : `Not found | ${BRAND.name}`);

  const settings = boot?.publicSettings;
  const supportEmail = settings?.supportEmail || BRAND.supportEmail;
  const supportPhone = settings?.supportPhone || "";
  const cancellationHours = settings?.cancellationWindowHours ?? 24;
  const payoutDays = settings?.payoutScheduleDays ?? 7;

  if (!known || !meta) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <EmptyState
          icon={FileText}
          title="Page not found"
          body="The document you're looking for doesn't exist."
          action={<Button className="rounded-full" onClick={() => navigate("/")}>Back to home</Button>}
        />
      </div>
    );
  }

  const crossLinks: Array<[Doc, string]> = [
    ["about", "About us"],
    ["contact", "Contact"],
    ["terms", "Terms of Use"],
    ["privacy", "Privacy Policy"],
    ["refund", "Refund policy"],
    ["partner-terms", "Partner terms"],
    ["disclaimer", "Disclaimer"],
    ["help", "Help Center"],
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <nav aria-label="Legal documents" className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4">
        {crossLinks.map(([d, label]) => (
          <button
            key={d}
            onClick={() => navigate(`/legal/${d}`)}
            aria-current={d === doc ? "page" : undefined}
            className={cn(
              "min-h-11 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition",
              d === doc ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground hover:border-primary/40"
            )}
          >
            {label}
          </button>
        ))}
      </nav>

      <header>
        <h1 className="navy-heading text-2xl font-bold sm:text-3xl">{meta.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{meta.sub}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Operated by {BRAND.legalEntity} · Last updated: {new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </p>
      </header>

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
        <p className="text-xs leading-relaxed text-amber-800">
          <strong>Template notice</strong> — this page contains placeholder text (marked as [Placeholders]) and
          generic policy language. Replace all bracketed details and have the final text reviewed by a qualified
          legal professional before launch.
        </p>
      </div>

      <article className="mt-8 space-y-2">
        {doc === "about" && <AboutDoc supportEmail={supportEmail} />}
        {doc === "contact" && <ContactDoc supportEmail={supportEmail} supportPhone={supportPhone} />}
        {doc === "terms" && <TermsDoc supportEmail={supportEmail} cancellationHours={cancellationHours} />}
        {doc === "privacy" && <PrivacyDoc supportEmail={supportEmail} />}
        {doc === "refund" && <RefundDoc cancellationHours={cancellationHours} supportEmail={supportEmail} />}
        {doc === "partner-terms" && <PartnerTermsDoc payoutDays={payoutDays} supportEmail={supportEmail} />}
        {doc === "disclaimer" && <DisclaimerDoc supportEmail={supportEmail} />}
        {doc === "help" && <HelpDoc supportEmail={supportEmail} supportPhone={supportPhone} />}
      </article>
    </div>
  );
}

// ── Typography helpers ────────────────────────────────────────────────────────

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="!mt-8 text-base font-bold text-foreground sm:text-lg">{children}</h2>;
}

function P({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mt-3 text-sm leading-relaxed text-muted-foreground", className)}>{children}</p>;
}

function UL({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="mt-3 space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
          <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// ── About ─────────────────────────────────────────────────────────────────────

function AboutDoc({ supportEmail }: { supportEmail: string }) {
  return (
    <>
      <H2>What MediSave is</H2>
      <P>
        {BRAND.name} is an online <strong className="text-foreground">discount discovery and booking platform</strong> for
        everyday healthcare services. We list genuine, capped discounts from verified clinics, diagnostic labs,
        hospitals, dental and eye-care centres, pharmacies, physiotherapy studios and home-healthcare providers,
        and let you book an offer in a few minutes.
      </P>
      <P>
        MediSave is <strong className="text-foreground">not a medical provider</strong>. We do not employ doctors,
        nurses, lab technicians or other health professionals, we do not provide medical advice, diagnosis,
        treatment or emergency services, and we do not participate in the delivery of any healthcare service.
        Every service is delivered solely by the agency you book with.
      </P>

      <H2>How it works</H2>
      <UL items={[
        <><strong className="text-foreground">1. Discover</strong> — search verified partners in your city, compare real discounts and read the full terms (inclusions, exclusions, expiry, daily caps) before you book.</>,
        <><strong className="text-foreground">2. Book &amp; pay your way</strong> — either pay the discounted amount securely through MediSave, or reserve the offer and pay the agency directly at the counter.</>,
        <><strong className="text-foreground">3. Redeem</strong> — show your unique voucher code at the agency. The agency verifies it against your booking and marks it redeemed.</>,
      ]} />

      <H2>Who does what</H2>
      <UL items={[
        <><strong className="text-foreground">Customers</strong> browse offers, book appointments, pay (online or at the agency) and redeem vouchers. Bookings made on MediSave are agreements between the customer and the agency.</>,
        <><strong className="text-foreground">Agencies (partners)</strong> create and maintain their profiles and offers, honour the discounts and terms they publish, verify vouchers and deliver the services. They are responsible for the quality, safety and compliance of their own services.</>,
        <><strong className="text-foreground">MediSave (the platform)</strong> verifies partner businesses before listing, presents offer information, processes online payments, provides vouchers and booking records, and operates support, refunds (for online payments) and moderation.</>,
      ]} />

      <H2>What MediSave is not</H2>
      <UL items={[
        "We are not a hospital, clinic, laboratory, pharmacy or insurer.",
        "We do not recommend, prescribe or endorse any specific treatment, test, medicine or clinical outcome.",
        "We do not store or process your medical records, prescriptions, symptoms or diagnoses.",
        "We are not an emergency service — for emergencies contact your local emergency number immediately.",
      ]} />

      <H2>Questions?</H2>
      <P>
        Write to us at <a className="font-medium text-primary hover:underline" href={`mailto:${supportEmail}`}>{supportEmail}</a> or
        visit the <button onClick={() => navigate("/legal/contact")} className="font-medium text-primary hover:underline">contact page</button>. See
        also our <button onClick={() => navigate("/legal/terms")} className="font-medium text-primary hover:underline">Terms of Use</button> and{" "}
        <button onClick={() => navigate("/legal/disclaimer")} className="font-medium text-primary hover:underline">Medical Disclaimer</button>.
      </P>
    </>
  );
}

// ── Contact ───────────────────────────────────────────────────────────────────

const SUBJECTS = ["Booking", "Payment", "Refund", "Account", "Partner with MediSave", "Other"] as const;

function ContactDoc({ supportEmail, supportPhone }: { supportEmail: string; supportPhone: string }) {
  return (
    <>
      <H2>Support desk</H2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="card-soft p-4">
          <Mail className="h-5 w-5 text-primary" aria-hidden />
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email</p>
          <a href={`mailto:${supportEmail}`} className="mt-0.5 block break-all text-sm font-medium text-foreground hover:text-primary">{supportEmail}</a>
        </div>
        <div className="card-soft p-4">
          <Phone className="h-5 w-5 text-primary" aria-hidden />
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Phone</p>
          {supportPhone ? (
            <a href={`tel:${supportPhone.replace(/[^\d+]/g, "")}`} className="mt-0.5 block text-sm font-medium text-foreground hover:text-primary">{supportPhone}</a>
          ) : (
            <p className="mt-0.5 text-sm text-muted-foreground">[Support phone number]</p>
          )}
        </div>
        <div className="card-soft p-4">
          <Clock className="h-5 w-5 text-primary" aria-hidden />
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Hours</p>
          <p className="mt-0.5 text-sm font-medium text-foreground">Mon–Sat, 9:00 AM – 6:00 PM IST</p>
        </div>
      </div>
      <P>
        For booking or refund queries, keep your booking reference (starts with <span className="font-mono text-foreground">MSB</span>) handy — it helps us find your
        records faster. Registered office: {BRAND.registeredAddress}.
      </P>
      <H2>Send us a message</H2>
      <ContactForm />
    </>
  );
}

function ContactForm() {
  const [form, setForm] = React.useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [ticketNo, setTicketNo] = React.useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("Please enter a valid email address.");
    if (form.message.trim().length < 10) return setError("Please describe your request in at least 10 characters.");

    setSubmitting(true);
    try {
      const res = await api.post<{ ticketNo: string }>("/api/public/leads", {
        kind: "SUPPORT",
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        subject: form.subject || "Support request",
        message: form.message.trim(),
      });
      setTicketNo(res.ticketNo);
      toast.success(`Request received — reference ${res.ticketNo}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not submit your request. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (ticketNo) {
    return (
      <div id="contact-form" className="mt-4 rounded-2xl border border-success/30 bg-success-soft px-5 py-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success" aria-hidden />
        <p className="mt-3 text-base font-semibold text-foreground">Request received</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Your ticket number is <span className="font-mono font-bold text-foreground">{ticketNo}</span>. We've sent a
          confirmation to <span className="font-medium text-foreground">{form.email}</span> and our team will respond
          within 24–48 hours.
        </p>
        <Button
          variant="outline"
          className="mt-4 min-h-11 rounded-full"
          onClick={() => {
            setTicketNo(null);
            setForm({ name: "", email: "", phone: "", subject: "", message: "" });
          }}
        >
          Submit another request
        </Button>
      </div>
    );
  }

  return (
    <form id="contact-form" onSubmit={submit} className="card-soft mt-4 space-y-4 p-5 sm:p-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="c-name" className="text-xs font-semibold">Name *</Label>
          <Input id="c-name" required value={form.name} onChange={set("name")} placeholder="Your full name" className="mt-1.5 h-11" autoComplete="name" />
        </div>
        <div>
          <Label htmlFor="c-email" className="text-xs font-semibold">Email *</Label>
          <Input id="c-email" required type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" className="mt-1.5 h-11" autoComplete="email" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="c-phone" className="text-xs font-semibold">Phone (optional)</Label>
          <Input id="c-phone" type="tel" value={form.phone} onChange={set("phone")} placeholder="+91…" className="mt-1.5 h-11" autoComplete="tel" />
        </div>
        <div>
          <Label htmlFor="c-subject" className="text-xs font-semibold">Subject</Label>
          <Select value={form.subject || undefined} onValueChange={(v) => setForm((f) => ({ ...f, subject: v }))}>
            <SelectTrigger id="c-subject" className="mt-1.5 min-h-11">
              <SelectValue placeholder="What is this about?" />
            </SelectTrigger>
            <SelectContent>
              {SUBJECTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor="c-message" className="text-xs font-semibold">Message *</Label>
        <Textarea id="c-message" required rows={5} value={form.message} onChange={set("message")} placeholder="Tell us what happened — include booking reference if you have one." className="mt-1.5" />
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">{error}</p>
      )}
      <Button type="submit" disabled={submitting} className="min-h-11 w-full rounded-full sm:w-auto sm:px-8">
        {submitting ? "Sending…" : "Send message"}
      </Button>
      <p className="text-xs leading-relaxed text-muted-foreground">
        By submitting, you agree that we may contact you about this request. See our{" "}
        <button type="button" onClick={() => navigate("/legal/privacy")} className="font-medium text-primary hover:underline">Privacy Policy</button>.
      </p>
    </form>
  );
}

// ── Terms ─────────────────────────────────────────────────────────────────────

function TermsDoc({ supportEmail, cancellationHours }: { supportEmail: string; cancellationHours: number }) {
  return (
    <>
      <H2>1. About these terms</H2>
      <P>
        These Terms of Use ("Terms") govern your access to and use of the {BRAND.name} website and mobile
        experience, operated by {BRAND.legalEntity} ("MediSave", "we", "us"). By using the platform you agree to
        these Terms. If you do not agree, please do not use MediSave.
      </P>

      <H2>2. Eligibility</H2>
      <UL items={[
        "You must be at least 18 years of age to create an account and make bookings.",
        "You agree to provide accurate, current and complete information during sign-up and booking.",
        "Bookings made for another person (e.g. a family member) remain your responsibility under these Terms.",
      ]} />

      <H2>3. Account responsibilities</H2>
      <UL items={[
        "Keep your password confidential; you are responsible for activity under your account.",
        "Notify us immediately of any unauthorised access via " + supportEmail + ".",
        "You may delete your account at any time; records we must retain for legal or accounting purposes will be retained per our Privacy Policy.",
      ]} />

      <H2>4. Bookings &amp; vouchers</H2>
      <UL items={[
        "A booking is a reservation for a discounted service at the listed agency — it is an agreement between you and the agency. MediSave is not a party to the delivery of the service.",
        "Each booking generates a unique voucher code. The code must be presented at the agency before the discounted price is applied and can be verified/redeemed once.",
        "Vouchers are valid until the offer expiry date shown at booking and may carry daily redemption caps and blackout dates.",
        "The discounted price applies only to the services listed in the offer's inclusions; anything outside them is billed by the agency at its standard rates.",
      ]} />

      <H2>5. Payments — two paths</H2>
      <UL items={[
        <><strong className="text-foreground">Pay online:</strong> the discounted amount is charged at booking through our payment gateway ([Payment Gateway Name]). MediSave collects this payment, deducts its platform commission, and settles the balance to the agency as per its payout schedule.</>,
        <><strong className="text-foreground">Pay at agency:</strong> you reserve the offer for free and pay the discounted amount directly to the agency when you visit. MediSave does not collect or hold this payment, and is therefore not responsible for it beyond facilitating the booking.</>,
      ]} />

      <H2>6. Cancellations &amp; refunds (summary)</H2>
      <P>
        Online bookings cancelled within the policy window (at least {cancellationHours} hours before the service
        time, unless the specific offer states otherwise) are eligible for a refund to the original payment method,
        typically within 5–7 business days. Pay-at-agency reservations are cancellations only — there is no refund
        because MediSave never collected the payment. See the full{" "}
        <button onClick={() => navigate("/legal/refund")} className="font-medium text-primary hover:underline">Cancellation &amp; Refund Policy</button>.
      </P>

      <H2>7. Acceptable use</H2>
      <UL items={[
        "Do not misuse the platform: no scraping, reverse engineering, attempting to breach security, or interfering with other users' access.",
        "Do not create fraudulent bookings, resell vouchers commercially, or manipulate reviews (reviews are only allowed after a redeemed booking).",
        "Do not upload unlawful, misleading or harmful content anywhere on the platform.",
      ]} />

      <H2>8. Agency information</H2>
      <P>
        Agency profiles, offer prices, inclusions, exclusions and availability are provided by the agencies.
        MediSave verifies partner businesses before listing and moderates content, but we do not guarantee that
        information remains unchanged between visits. If something at an agency doesn't match its listing, please
        report it to support.
      </P>

      <H2>9. Limitation of liability</H2>
      <P>
        To the maximum extent permitted by law, MediSave's aggregate liability arising out of or relating to your
        use of the platform is limited to the total platform fees (commission) MediSave earned on the booking(s)
        giving rise to the claim. MediSave is not liable for the clinical quality, safety, suitability or outcome
        of any service delivered by an agency, nor for indirect, incidental or consequential losses. Nothing in
        these Terms limits liability that cannot be limited by law.
      </P>

      <H2>10. Governing law &amp; changes</H2>
      <UL items={[
        "These Terms are governed by the laws of " + BRAND.jurisdiction + ", and the courts at [Jurisdiction / City] shall have exclusive jurisdiction.",
        "We may update these Terms; material changes will be notified on the platform. Continued use after changes take effect constitutes acceptance.",
        `Questions about these Terms: ${supportEmail}.`,
      ]} />
    </>
  );
}

// ── Privacy ───────────────────────────────────────────────────────────────────

function PrivacyDoc({ supportEmail }: { supportEmail: string }) {
  return (
    <>
      <H2>1. Overview</H2>
      <P>
        This Privacy Policy explains what personal data {BRAND.legalEntity} ("MediSave") collects when you use the
        platform, why we collect it, who we share it with, and the rights you have. The policy applies to customers
        and, where indicated, agency partner users.
      </P>

      <H2>2. Data we collect</H2>
      <UL items={[
        <><strong className="text-foreground">Account data:</strong> name, email address, phone number, password (stored only as a salted hash), and your preferences such as selected city.</>,
        <><strong className="text-foreground">Booking records:</strong> the offers you book, booking references, voucher codes, amounts, payment status, redemption status and cancellation/refund history.</>,
        <><strong className="text-foreground">Support records:</strong> messages you send us, including your email/phone and ticket history.</>,
        <><strong className="text-foreground">Technical data:</strong> basic request logs needed for security and reliability.</>,
      ]} />
      <P>
        <strong className="text-foreground">We do not collect medical records, symptoms, diagnoses, prescriptions or
        clinical history.</strong> Offers on MediSave are described in service terms (e.g. "full-body checkup
        package"), and bookings never require you to share health data with us.
      </P>

      <H2>3. How we use your data</H2>
      <UL items={[
        "To create and secure your account and authenticate you.",
        "To create, store and redeem bookings and vouchers, and to prevent duplicate or fraudulent redemption.",
        "To process online payments and refunds through our payment gateway.",
        "To send transactional notifications (booking confirmation, reminders, refund status) via email or WhatsApp, only where you have opted in for non-essential channels.",
        "To provide support and resolve disputes.",
        "To measure aggregate, de-identified usage of the platform so we can improve it.",
      ]} />

      <H2>4. Payments</H2>
      <P>
        Online payments are processed by our external payment gateway ([Payment Gateway Name]). Your card, UPI or
        net-banking credentials are entered on the gateway's secure page and are <strong className="text-foreground">never stored
        on MediSave servers</strong>. We receive only the payment status and a masked reference required for
        reconciliation and refunds.
      </P>

      <H2>5. Sharing with agencies and others</H2>
      <UL items={[
        <><strong className="text-foreground">With the agency you book:</strong> only the booking essentials — your name, phone number, voucher code and the booked offer details — so they can verify and serve you. Agencies do not receive your payment credentials or password.</>,
        <><strong className="text-foreground">With service providers:</strong> email/WhatsApp delivery, payment processing and cloud hosting providers, each bound by confidentiality obligations and only for the purposes above.</>,
        <><strong className="text-foreground">With authorities:</strong> where required by applicable law, court order or to prevent fraud.</>,
        "We do not sell your personal data.",
      ]} />

      <H2>6. Retention</H2>
      <P>
        Booking and payment records are retained for the period required by tax and accounting laws (typically 8
        years after the financial year of the transaction). Support tickets are retained for up to 24 months.
        Account data is retained while your account is active and deleted or anonymised after deletion requests,
        subject to legal retention duties.
      </P>

      <H2>7. Security</H2>
      <UL items={[
        "Passwords are stored as bcrypt hashes, never in plain text.",
        "Sessions use signed, httpOnly cookies; all traffic runs over HTTPS.",
        "Access to production data is restricted to authorised personnel and audited.",
        "No method of transmission is 100% secure — please use strong, unique passwords and contact us if you suspect misuse.",
      ]} />

      <H2>8. Your rights</H2>
      <UL items={[
        "Access and correction: view and edit your profile details in your account settings.",
        "Deletion: request account deletion; we will remove data not required to be retained by law.",
        "Opt-out: manage email and WhatsApp consent in settings, and use the unsubscribe link in any message.",
        "Grievances: contact our grievance officer at " + supportEmail + " (Grievance Officer: [Officer Name]). We respond within 30 days.",
      ]} />

      <H2>9. Children's privacy</H2>
      <P>
        MediSave is not directed at children under 18. We do not knowingly create accounts for minors. Bookings for
        a child (e.g. a paediatric consultation) must be made by an adult, and only the adult's data is collected.
      </P>

      <H2>10. Changes &amp; contact</H2>
      <P>
        We may update this policy; the "last updated" date above will change. Continued use after an update
        constitutes acceptance. Registered office: {BRAND.registeredAddress}. Questions: {supportEmail}.
      </P>
    </>
  );
}

// ── Refund ────────────────────────────────────────────────────────────────────

function RefundDoc({ cancellationHours, supportEmail }: { cancellationHours: number; supportEmail: string }) {
  return (
    <>
      <H2>Online payments — refundable</H2>
      <P>
        If you paid online through MediSave, you can cancel from{" "}
        <strong className="text-foreground">My Bookings → your booking → Cancel booking</strong>. Cancellations made at
        least <strong className="text-foreground">{cancellationHours} hours before the service time</strong> (unless the
        specific offer states a different window) are eligible for a refund of the amount you paid.
      </P>
      <UL items={[
        "Refunds are initiated to the original payment method and typically reflect in 5–7 business days, depending on your bank or card issuer.",
        "You can track refund status on the booking page; statuses move from Refund initiated to Refunded.",
        "Cancel after the window, or not show up (no-show): the booking may be marked completed with no refund, as the agency reserved the slot for you.",
      ]} />

      <H2>Pay-at-agency — cancellation only</H2>
      <P>
        For offers marked <strong className="text-foreground">Pay at agency</strong>, MediSave never collects your money —
        you pay the agency directly at the counter. Cancelling such a booking simply releases the slot and invalidates
        the voucher. <strong className="text-foreground">No refund applies</strong> because there was no payment to refund.
        Any deposit or advance you paid directly to the agency is governed solely by the agency's own policy.
      </P>

      <H2>Failed or duplicate payments</H2>
      <UL items={[
        "If money was debited but no booking was created, the gateway usually auto-reverses within 5–7 business days. If it doesn't, contact support with your transaction reference.",
        "If you were charged twice for the same booking, we refund the duplicate in full after verification.",
      ]} />

      <H2>How to cancel — step by step</H2>
      <UL items={[
        "Open My Bookings (web menu or the bottom tab on mobile).",
        "Select the booking and tap Cancel booking.",
        "Choose a reason (optional) and confirm. For eligible online bookings the refund is initiated automatically.",
      ]} />

      <H2>Agency cancellations</H2>
      <P>
        If an agency cancels or cannot honour a confirmed booking, online payments are refunded in full to the
        original method regardless of the cancellation window, and we follow up with the agency to prevent repeats.
      </P>

      <H2>Disputes</H2>
      <P>
        Raise a dispute within 7 days of the issue via the{" "}
        <button onClick={() => navigate("/legal/contact")} className="font-medium text-primary hover:underline">contact form</button>{" "}
        (choose subject "Refund") or email {supportEmail} with your booking reference (MSB…). We review every case
        against the offer's stated terms and respond within 48 hours.
      </P>
      <P className="text-xs">
        This policy is a platform summary; the specific terms shown on each offer at the time of booking take
        precedence where they differ.
      </P>
    </>
  );
}

// ── Partner terms ─────────────────────────────────────────────────────────────

function PartnerTermsDoc({ payoutDays, supportEmail }: { payoutDays: number; supportEmail: string }) {
  return (
    <>
      <H2>1. Scope</H2>
      <P>
        These Partner Terms apply to healthcare providers ("Agencies") that list offers on {BRAND.name}, operated
        by {BRAND.legalEntity}. They supplement, and must be read with, the master agreement signed during
        onboarding ([Agreement reference]). Listing on MediSave does not transfer ownership of your customer
        relationships — bookings remain between you and your customers.
      </P>

      <H2>2. Agency obligations</H2>
      <UL items={[
        <><strong className="text-foreground">Accurate information:</strong> profiles, prices, inclusions, exclusions, opening hours and availability must be accurate and kept up to date.</>,
        <><strong className="text-foreground">Honour listed offers:</strong> you must honour every published discount and its stated terms for any customer presenting a valid, unexpired, unredeemed voucher.</>,
        <><strong className="text-foreground">Verification:</strong> submit the business registration and category-specific licences requested during onboarding; inform us of any change in status.</>,
        <><strong className="text-foreground">Voucher duties:</strong> verify voucher codes through the partner portal at the time of service, mark them redeemed once served, and never redeem a code without providing the service.</>,
        <><strong className="text-foreground">Service standards:</strong> deliver the booked service with reasonable skill and care, and comply with all laws applicable to your services.</>,
      ]} />

      <H2>3. Commission &amp; settlements</H2>
      <UL items={[
        "MediSave earns a platform commission on online bookings, deducted before settlement as per your agreed rate ([Commission %]).",
        "Pay-at-agency bookings: the customer pays you directly; MediSave charges no processing on that amount (commission model per agreement).",
        `Online amounts for redeemed bookings accumulate in your pending balance and are released on a ${payoutDays}-day payout cycle to your registered bank account, after refunds/adjustments.`,
        "You can download settlement and payout statements from the partner portal; discrepancies must be raised within 15 days of a statement.",
      ]} />

      <H2>4. Content &amp; moderation</H2>
      <UL items={[
        "You are responsible for the text and pricing of your offers. MediSave may edit, request changes to, or remove content that is inaccurate, misleading or violates our policies.",
        "Claims must be factual and service-based (e.g. what a package includes). Prohibited: cure guarantees, outcome promises, before/after clinical claims, or anything suggesting emergency capability.",
        "MediSave may display agency ratings and verified reviews collected through the platform.",
      ]} />

      <H2>5. Suspension &amp; grounds for removal</H2>
      <UL items={[
        "Repeated voucher non-honouring, price switching at the counter, or misleading listings.",
        "Fraudulent redemptions (redeeming codes without service), review manipulation, or abuse of customer data.",
        "Lapse of required licences or registration, or conduct that exposes customers or MediSave to legal risk.",
        "Suspension may be immediate where customer interests are at risk; you will be notified with reasons and an appeal path where applicable.",
      ]} />

      <H2>6. Compliance responsibility</H2>
      <P>
        <strong className="text-foreground">Responsibility for the legality, quality, safety and professional compliance
        of the medical or healthcare services you deliver rests solely with the Agency.</strong> MediSave is a
        technology and marketing platform; it does not supervise, audit clinical practice, or interfere with
        clinical judgement. You must maintain all registrations, licences, consents and record-keeping duties that
        apply to your profession and location.
      </P>

      <H2>7. Data protection</H2>
      <P>
        Booking data shared with you (customer name, phone, voucher) may be used only to fulfil that booking and for
        legally required records. You may not add customers to marketing lists without their consent, or transfer
        booking data to third parties. Notify us within 48 hours of any data breach affecting booking data.
      </P>

      <H2>8. Termination</H2>
      <UL items={[
        "Either party may end the listing relationship with 30 days' written notice.",
        "On termination, active offers are unpublished, vouchers issued before termination remain redeemable until expiry, and final settlement occurs on the next payout cycle after reconciliation.",
        "Sections on settlements, data protection and liability survive termination.",
      ]} />

      <H2>9. Contact</H2>
      <P>
        Partnerships and partner support: {supportEmail} (subject: "Partner"). Registered office: {BRAND.registeredAddress}.
      </P>
    </>
  );
}

// ── Disclaimer ────────────────────────────────────────────────────────────────

function DisclaimerDoc({ supportEmail }: { supportEmail: string }) {
  return (
    <>
      <div className="!mt-0 rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
        <p className="flex items-start gap-2.5 text-sm font-semibold leading-relaxed text-red-700">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          MediSave is not a medical service provider and does not provide medical advice, diagnosis, treatment or
          emergency care of any kind. In an emergency, contact your local emergency number or the nearest hospital
          immediately — do not use this platform.
        </p>
      </div>

      <H2>No medical advice</H2>
      <P>
        All content on MediSave — offer titles, package descriptions, service lists and agency profiles — is
        provided for informational and transactional purposes only. Nothing on the platform constitutes medical
        advice, a recommendation of any treatment, or an encouragement to undergo (or avoid) any procedure. Always
        consult a qualified healthcare professional about what is appropriate for your situation.
      </P>

      <H2>Platform, not provider</H2>
      <P>
        MediSave connects you with independent, verified healthcare providers. When you book an offer, the service
        agreement is between you and the agency; the agency alone is responsible for the delivery, quality, safety
        and outcomes of the services, and for all professional and regulatory compliance. MediSave's role is limited
        to discovery, booking, vouchers and payment facilitation.
      </P>

      <H2>No professional relationship</H2>
      <P>
        Using MediSave, browsing offers or communicating with agencies through the platform does not create a
        doctor–patient or any other professional relationship with MediSave. Reviews on the platform reflect
        individual customer experiences and are not a guarantee of results for any individual.
      </P>

      <H2>Accuracy of listings</H2>
      <P>
        Prices, inclusions and availability are supplied by agencies and may change without notice; each offer's
        stated terms govern what is included. Discount language on the platform (e.g. "Save up to X%") refers only
        to the listed price of the specific services included in that offer.
      </P>

      <H2>Limitation of warranties</H2>
      <P>
        The platform is provided on an "as is" and "as available" basis without warranties of any kind, express or
        implied, to the fullest extent permitted by law. MediSave disclaims liability for the clinical aspects of
        any booked service, as set out in our{" "}
        <button onClick={() => navigate("/legal/terms")} className="font-medium text-primary hover:underline">Terms of Use</button>.
      </P>

      <H2>Report a concern</H2>
      <P>
        If a listing appears inaccurate, unsafe or misleading, report it to {supportEmail} with the agency name and
        offer details — our moderation team reviews every report.
      </P>
    </>
  );
}

// ── Help ──────────────────────────────────────────────────────────────────────

function HelpDoc({ supportEmail, supportPhone }: { supportEmail: string; supportPhone: string }) {
  const { boot } = useApp();
  const faqs = boot?.faqs ?? [];

  return (
    <>
      <H2>Quick links</H2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {[
          { icon: CalendarCheck2, title: "My bookings", body: "View vouchers, cancel or track refunds.", action: () => navigate("/account/bookings") },
          { icon: Wallet, title: "Refund policy", body: "Windows, timelines and disputes.", action: () => navigate("/legal/refund") },
          { icon: Building2, title: "Partner signup", body: "List your clinic, lab or pharmacy.", action: () => navigate("/signup?role=agency") },
        ].map((q) => (
          <button key={q.title} onClick={q.action} className="card-soft group flex flex-col items-start p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent">
              <q.icon className="h-5 w-5 text-primary" aria-hidden />
            </span>
            <span className="mt-2.5 flex items-center gap-1 text-sm font-semibold text-foreground group-hover:text-primary">
              {q.title} <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="mt-0.5 text-xs text-muted-foreground">{q.body}</span>
          </button>
        ))}
      </div>

      <H2>Frequently asked questions</H2>
      {faqs.length > 0 ? (
        <Accordion type="single" collapsible className="card-soft mt-3 px-4 sm:px-5">
          {faqs.map((f, i) => (
            <AccordionItem key={f.id} value={`hfaq-${i}`} className="border-border/70 last:border-0">
              <AccordionTrigger className="py-4 text-left text-sm font-semibold text-foreground hover:text-primary hover:no-underline">
                {f.question}
              </AccordionTrigger>
              <AccordionContent className="pb-4 text-sm leading-relaxed text-muted-foreground">{f.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">FAQs are loading…</p>
      )}

      <H2>Still need help?</H2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Use the form below — or email{" "}
        <a href={`mailto:${supportEmail}`} className="font-medium text-primary hover:underline">{supportEmail}</a>
        {supportPhone && (
          <>
            {" "}or call{" "}
            <a href={`tel:${supportPhone.replace(/[^\d+]/g, "")}`} className="font-medium text-primary hover:underline">{supportPhone}</a>
          </>
        )}
        . Tickets are answered within 24–48 hours.
      </p>
      <ContactForm />

      <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <Home className="h-3.5 w-3.5" aria-hidden />
        <button onClick={() => navigate("/")} className="font-medium text-primary hover:underline">Back to home</button>
        <span aria-hidden>·</span>
        <LifeBuoy className="h-3.5 w-3.5" aria-hidden />
        <span>Support hours: Mon–Sat, 9 AM – 6 PM IST</span>
      </p>
    </>
  );
}
