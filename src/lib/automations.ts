import { db } from "@/lib/db";
import { AUTOMATION_WORKFLOWS, ROLES } from "@/lib/constants";
import { formatINR } from "@/lib/money";
import { getSettings } from "@/lib/settings";

// ─── Channel adapters ────────────────────────────────────────────────────────
// Real providers (e.g. FlexiFunnels email/SMS, MSG91, WhatsApp Business API) plug in here.
// Until keys are configured, messages are logged with status SIMULATED — nothing is lost.

type Channel = "EMAIL" | "SMS" | "WHATSAPP";

interface OutboundMessage {
  channel: Channel;
  to: string;
  template: string;
  subject?: string;
  body: string;
}

async function sendMessage(msg: OutboundMessage) {
  const provider = msg.channel === "EMAIL" ? "SIMULATED_EMAIL_ADAPTER" : msg.channel === "SMS" ? "SIMULATED_SMS_ADAPTER" : "SIMULATED_WA_ADAPTER";
  await db.messageLog.create({
    data: {
      channel: msg.channel,
      to: msg.to,
      template: msg.template,
      subject: msg.subject,
      body: msg.body,
      status: "SIMULATED",
      provider,
    },
  });
}

// ─── Core workflow runner ────────────────────────────────────────────────────

export interface AutomationInput {
  workflow: string;
  entityRef?: string;
  payload?: Record<string, unknown>;
  notifications: Array<{
    userId?: string;
    audience: "CUSTOMER" | "AGENCY" | "ADMIN";
    title: string;
    body: string;
    type: string;
    link?: string;
  }>;
  messages: OutboundMessage[];
}

export async function runAutomation(input: AutomationInput) {
  try {
    for (const n of input.notifications) {
      if (n.userId) {
        await db.notification.create({
          data: {
            userId: n.userId,
            audience: n.audience,
            title: n.title,
            body: n.body,
            type: n.type,
            link: n.link,
          },
        });
      }
    }
    for (const m of input.messages) {
      await sendMessage(m);
    }
    await db.automationLog.create({
      data: {
        workflow: input.workflow,
        status: "SENT",
        entityRef: input.entityRef,
        channelsJson: JSON.stringify([...new Set(input.messages.map((m) => m.channel))]),
        payloadJson: JSON.stringify(input.payload ?? {}),
      },
    });
  } catch (err) {
    await db.automationLog
      .create({
        data: {
          workflow: input.workflow,
          status: "FAILED",
          entityRef: input.entityRef,
          payloadJson: JSON.stringify({ error: String(err) }),
        },
      })
      .catch(() => null);
  }
}

async function adminIds(): Promise<string[]> {
  const admins = await db.user.findMany({ where: { role: ROLES.ADMIN, status: "ACTIVE" }, select: { id: true } });
  return admins.map((a) => a.id);
}

// ─── Typed workflow helpers (one per spec'd automation) ──────────────────────

interface BookingLike {
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  payRoute: string;
  finalAmount: number;
  totalCharged: number;
  agency: { name: string; email?: string | null };
  offer: { title: string; expiresAt: Date };
}

export async function notifySignupWelcome(user: { id: string; name: string; email: string; role: string }) {
  const isCustomer = user.role === ROLES.CUSTOMER;
  await runAutomation({
    workflow: AUTOMATION_WORKFLOWS.SIGNUP_WELCOME,
    entityRef: user.id,
    payload: { email: user.email, role: user.role },
    notifications: [
      {
        userId: user.id,
        audience: isCustomer ? "CUSTOMER" : "AGENCY",
        title: isCustomer ? "Welcome to MediSave" : "Welcome to MediSave Partners",
        body: isCustomer
          ? `Hi ${user.name}, save on verified healthcare services near you. Explore offers and book in minutes.`
          : `Hi ${user.name}, complete your agency profile and submit it for approval to start receiving bookings.`,
        type: "SYSTEM",
        link: isCustomer ? "#/" : "#/partner",
      },
    ],
    messages: [
      {
        channel: "EMAIL",
        to: user.email,
        template: isCustomer ? "customer_welcome" : "partner_welcome",
        subject: isCustomer ? "Welcome to MediSave — healthcare savings start here" : "Welcome to MediSave Partner Portal",
        body: isCustomer
          ? `Hi ${user.name},\n\nWelcome to MediSave! Discover verified clinics, labs, hospitals and more with transparent discounts.\n\n— The MediSave Team`
          : `Hi ${user.name},\n\nYour partner account is ready. Complete the onboarding checklist to get your agency approved and listed.\n\n— MediSave Partners`,
      },
    ],
  });
}

export async function notifyAgencyApplication(agency: { id: string; name: string }, owner: { id: string; name: string; email: string }) {
  const settings = await getSettings();
  const admins = await adminIds();
  await runAutomation({
    workflow: AUTOMATION_WORKFLOWS.AGENCY_APPLICATION,
    entityRef: agency.id,
    payload: { agency: agency.name },
    notifications: [
      {
        userId: owner.id,
        audience: "AGENCY",
        title: "Application received",
        body: `Thanks! ${agency.name} was submitted for approval. Our team typically reviews within 2–3 business days.`,
        type: "AGENCY",
        link: "#/partner",
      },
      ...admins.map((id) => ({
        userId: id,
        audience: "ADMIN" as const,
        title: "New agency application",
        body: `${agency.name} (${owner.email}) submitted an application for approval.`,
        type: "AGENCY",
        link: "#/admin/agencies",
      })),
    ],
    messages: [
      {
        channel: "EMAIL",
        to: owner.email,
        template: "agency_application_received",
        subject: "MediSave — we received your agency application",
        body: `Hi ${owner.name},\n\nWe received the application for ${agency.name}. We'll notify you once the review is complete.\n\n— MediSave Partners`,
      },
      {
        channel: "EMAIL",
        to: settings.supportEmail,
        template: "admin_agency_application",
        subject: `[Action needed] New agency application: ${agency.name}`,
        body: `Agency "${agency.name}" applied via the partner portal. Review it in Admin → Agency approvals.`,
      },
    ],
  });
}

export async function notifyAgencyStatus(agency: { name: string }, owner: { id: string; email: string; name: string }, status: string, reason?: string) {
  const map: Record<string, { title: string; body: string }> = {
    APPROVED: { title: "Agency approved", body: `${agency.name} is approved and live on MediSave. Add offers to start receiving bookings.` },
    REJECTED: { title: "Application rejected", body: `Unfortunately the application for ${agency.name} was rejected.${reason ? ` Reason: ${reason}` : ""}` },
    SUSPENDED: { title: "Agency suspended", body: `${agency.name} has been suspended and is hidden from customers.${reason ? ` Reason: ${reason}` : ""}` },
    CHANGES_REQUESTED: { title: "Changes requested", body: `Please update your agency profile: ${reason ?? "see admin notes"}.` },
  };
  const m = map[status];
  if (!m) return;
  await runAutomation({
    workflow: AUTOMATION_WORKFLOWS.AGENCY_STATUS,
    entityRef: agency.name,
    payload: { status, reason },
    notifications: [{ userId: owner.id, audience: "AGENCY", title: m.title, body: m.body, type: "AGENCY", link: "#/partner" }],
    messages: [
      {
        channel: "EMAIL",
        to: owner.email,
        template: `agency_${status.toLowerCase()}`,
        subject: `MediSave — ${m.title}`,
        body: `Hi ${owner.name},\n\n${m.body}\n\n— MediSave Partners`,
      },
    ],
  });
}

export async function notifyNewBooking(b: BookingLike & { agencyId: string }) {
  const isOnline = b.payRoute === "ONLINE";
  const admins = await adminIds();
  const agencyRow = await db.agency.findUnique({ where: { id: b.agencyId } }).catch(() => null);
  const ownerUserId = agencyRow?.ownerUserId ?? undefined;
  await runAutomation({
    workflow: isOnline ? AUTOMATION_WORKFLOWS.BOOKING_ONLINE : AUTOMATION_WORKFLOWS.BOOKING_PAY_AT_AGENCY,
    entityRef: b.reference,
    payload: { reference: b.reference, payRoute: b.payRoute, amount: b.finalAmount },
    notifications: [
      {
        userId: undefined,
        audience: "CUSTOMER",
        title: isOnline ? "Booking confirmed — voucher ready" : "Reservation confirmed",
        body: isOnline
          ? `Your booking ${b.reference} at ${b.agency.name} is confirmed. Show your voucher before the offer expires.`
          : `Your reservation ${b.reference} at ${b.agency.name} is confirmed. Pay ${formatINR(b.finalAmount)} directly at the agency.`,
        type: "BOOKING",
        link: `#/booking/${b.reference}`,
      },
      ...(ownerUserId
        ? [
            {
              userId: ownerUserId,
              audience: "AGENCY" as const,
              title: isOnline ? "New paid booking" : "New pay-at-agency reservation",
              body: `${b.offer.title} for ${b.customerName} — ${b.reference}. Validate the voucher when the customer visits.`,
              type: "BOOKING",
              link: "#/partner/bookings",
            },
          ]
        : []),
      ...admins.map((id) => ({
        userId: id,
        audience: "ADMIN" as const,
        title: isOnline ? "New online booking" : "New pay-at-agency booking",
        body: `${b.reference} · ${b.agency.name} · ${isOnline ? `Paid ${formatINR(b.totalCharged)}` : `Pay at agency ${formatINR(b.finalAmount)}`}`,
        type: "BOOKING",
        link: "#/admin/bookings",
      })),
    ],
    messages: [
      {
        channel: "EMAIL",
        to: b.customerEmail,
        template: isOnline ? "booking_confirmed_online" : "booking_reserved_pay_at_agency",
        subject: isOnline ? `Voucher confirmed — ${b.reference}` : `Reservation confirmed — ${b.reference}`,
        body: isOnline
          ? `Hi ${b.customerName},\n\nBooking ${b.reference} at ${b.agency.name} is confirmed. Offer: ${b.offer.title}. Amount paid: ${formatINR(b.totalCharged)}. Show your voucher in "My bookings" before it expires on ${b.offer.expiresAt.toDateString()}.\n\n— MediSave`
          : `Hi ${b.customerName},\n\nYour reservation ${b.reference} at ${b.agency.name} is confirmed. You will pay ${formatINR(b.finalAmount)} directly at the agency — MediSave does not collect this payment. Offer: ${b.offer.title}.\n\n— MediSave`,
      },
      {
        channel: "SMS",
        to: b.customerPhone,
        template: isOnline ? "booking_confirmed_online_sms" : "booking_reserved_sms",
        body: isOnline
          ? `MediSave: Booking ${b.reference} confirmed for ${b.agency.name}. Paid ${formatINR(b.totalCharged)}. Show voucher MS app before expiry.`
          : `MediSave: Reservation ${b.reference} confirmed. Pay ${formatINR(b.finalAmount)} directly at ${b.agency.name}. Show voucher on visit.`,
      },
    ],
  });
}

export async function notifyVoucherRedeemed(b: BookingLike, customerUserId: string) {
  await runAutomation({
    workflow: AUTOMATION_WORKFLOWS.VOUCHER_REDEEMED,
    entityRef: b.reference,
    payload: { reference: b.reference },
    notifications: [
      {
        userId: customerUserId,
        audience: "CUSTOMER",
        title: "Voucher redeemed — how was it?",
        body: `Your voucher ${b.reference} at ${b.agency.name} was redeemed. Leave a rating and review to help others.`,
        type: "REVIEW",
        link: `#/booking/${b.reference}`,
      },
    ],
    messages: [
      {
        channel: "EMAIL",
        to: b.customerEmail,
        template: "voucher_redeemed_review_request",
        subject: `How was your visit to ${b.agency.name}?`,
        body: `Hi ${b.customerName},\n\nYour voucher ${b.reference} was redeemed. Rate your experience and help others save on healthcare.\n\n— MediSave`,
      },
    ],
  });
}

export async function notifyBookingCancelled(b: BookingLike, customerUserId: string, reason?: string) {
  const admins = await adminIds();
  await runAutomation({
    workflow: AUTOMATION_WORKFLOWS.BOOKING_CANCELLED,
    entityRef: b.reference,
    payload: { reference: b.reference, reason },
    notifications: [
      {
        userId: customerUserId,
        audience: "CUSTOMER",
        title: "Booking cancelled",
        body: `Booking ${b.reference} at ${b.agency.name} was cancelled.${b.payRoute === "ONLINE" ? " If eligible, your refund will be processed per policy." : ""}`,
        type: "BOOKING",
        link: `#/booking/${b.reference}`,
      },
      ...admins.map((id) => ({
        userId: id,
        audience: "ADMIN" as const,
        title: "Booking cancelled",
        body: `${b.reference} · ${b.agency.name} was cancelled. ${reason ?? ""}`,
        type: "BOOKING",
        link: "#/admin/bookings",
      })),
    ],
    messages: [
      {
        channel: "EMAIL",
        to: b.customerEmail,
        template: "booking_cancelled",
        subject: `Booking cancelled — ${b.reference}`,
        body: `Hi ${b.customerName},\n\nYour booking ${b.reference} was cancelled. ${reason ? `Reason: ${reason}. ` : ""}${b.payRoute === "ONLINE" ? "Refunds are processed as per our cancellation policy." : "No payment was collected online."}\n\n— MediSave`,
      },
    ],
  });
}

export async function notifyRefund(b: BookingLike, customerUserId: string, amount: number, stage: "INITIATED" | "COMPLETED", refundIdStr: string) {
  await runAutomation({
    workflow: AUTOMATION_WORKFLOWS.REFUND,
    entityRef: b.reference,
    payload: { reference: b.reference, amount, stage, refundId: refundIdStr },
    notifications: [
      {
        userId: customerUserId,
        audience: "CUSTOMER",
        title: stage === "INITIATED" ? "Refund initiated" : "Refund completed",
        body:
          stage === "INITIATED"
            ? `A refund of ${formatINR(amount)} for ${b.reference} has been initiated. It usually reflects in 5–7 business days.`
            : `Your refund of ${formatINR(amount)} for ${b.reference} is complete.`,
        type: "BOOKING",
        link: `#/booking/${b.reference}`,
      },
    ],
    messages: [
      {
        channel: "EMAIL",
        to: b.customerEmail,
        template: stage === "INITIATED" ? "refund_initiated" : "refund_completed",
        subject: stage === "INITIATED" ? `Refund initiated — ${b.reference}` : `Refund completed — ${b.reference}`,
        body: `Hi ${b.customerName},\n\n${stage === "INITIATED" ? `We've initiated a refund of ${formatINR(amount)} for booking ${b.reference}.` : `Your refund of ${formatINR(amount)} for booking ${b.reference} is complete.`}\n\n— MediSave`,
      },
    ],
  });
}

export async function notifyPendingPayoutReminder() {
  const pending = await db.payout.findMany({ where: { status: { in: ["PENDING", "PROCESSING"] } }, include: { agency: true } });
  if (pending.length === 0) return;
  const admins = await adminIds();
  const settings = await getSettings();
  await runAutomation({
    workflow: AUTOMATION_WORKFLOWS.PAYOUT_REMINDER,
    entityRef: `${pending.length}-payouts`,
    payload: { count: pending.length, total: pending.reduce((s, p) => s + p.netAmount, 0) },
    notifications: admins.map((id) => ({
      userId: id,
      audience: "ADMIN" as const,
      title: "Pending payouts need action",
      body: `${pending.length} payout(s) totalling ${formatINR(pending.reduce((s, p) => s + p.netAmount, 0))} await release (schedule: ${settings.payoutScheduleDays} days).`,
      type: "PAYOUT",
      link: "#/admin/payouts",
    })),
    messages: [
      {
        channel: "EMAIL",
        to: settings.supportEmail,
        template: "payout_reminder_admin",
        subject: `[MediSave] ${pending.length} pending payouts awaiting release`,
        body: `Admin reminder: release payouts per the ${settings.payoutScheduleDays}-day schedule.`,
      },
    ],
  });
}

export async function notifyAbandonedCheckout(
  lead: { id: string; email?: string | null; phone?: string | null; name?: string | null },
  offerTitle: string,
  consent: boolean
) {
  // Reminder only where consent was explicitly captured (product rule)
  if (!consent) return;
  await runAutomation({
    workflow: AUTOMATION_WORKFLOWS.ABANDONED_CHECKOUT,
    entityRef: lead.id,
    payload: { offerId: lead.id, offerTitle, consent },
    notifications: [],
    messages: lead.email
      ? [
          {
            channel: "EMAIL" as Channel,
            to: lead.email,
            template: "abandoned_checkout_reminder",
            subject: `Still thinking about "${offerTitle}"?`,
            body: `Hi${lead.name ? ` ${lead.name}` : ""},\n\nYour selected health offer "${offerTitle}" is still available. Complete your booking before it expires.\n\n— MediSave`,
          },
        ]
      : [],
  });
}

// ─── Scheduled jobs (idempotent; invoked by admin portal timer or /api/cron) ─

export async function runDueScheduledAutomations(): Promise<{ voucherReminders: number; payoutReminders: boolean }> {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  // 1) Voucher expiry reminders — 24h before expiry, where appropriate
  const expiring = await db.voucher.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: { gte: now, lte: in24h },
      booking: { status: { in: ["CONFIRMED", "RESERVED"] } },
    },
    include: { booking: { include: { offer: true, agency: true } } },
  });
  let voucherReminders = 0;
  for (const v of expiring) {
    const already = await db.automationLog.findFirst({
      where: { workflow: AUTOMATION_WORKFLOWS.VOUCHER_REMINDER, entityRef: v.booking.reference },
    });
    if (already) continue;
    await runAutomation({
      workflow: AUTOMATION_WORKFLOWS.VOUCHER_REMINDER,
      entityRef: v.booking.reference,
      payload: { reference: v.booking.reference, expiresAt: v.expiresAt },
      notifications: [
        {
          userId: v.booking.customerId,
          audience: "CUSTOMER",
          title: "Your voucher expires soon",
          body: `Voucher ${v.code} for "${v.booking.offer.title}" at ${v.booking.agency.name} expires on ${v.expiresAt.toLocaleString("en-IN")}. Redeem it in time!`,
          type: "VOUCHER",
          link: `#/booking/${v.booking.reference}`,
        },
      ],
      messages: [
        {
          channel: "EMAIL",
          to: v.booking.customerEmail,
          template: "voucher_expiry_reminder",
          subject: `Your MediSave voucher expires in 24 hours`,
          body: `Hi ${v.booking.customerName},\n\nReminder: voucher ${v.code} (${v.booking.offer.title} at ${v.booking.agency.name}) expires ${v.expiresAt.toLocaleString("en-IN")}.\n\n— MediSave`,
        },
        {
          channel: "SMS",
          to: v.booking.customerPhone,
          template: "voucher_expiry_reminder_sms",
          body: `MediSave: Voucher ${v.code} expires in 24h. Visit ${v.booking.agency.name} before expiry.`,
        },
      ],
    });
    voucherReminders++;
  }

  // 2) Pending payout reminder for admin (runs at most once per day)
  const lastPayoutReminder = await db.automationLog.findFirst({
    where: { workflow: AUTOMATION_WORKFLOWS.PAYOUT_REMINDER, createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
  });
  let payoutReminders = false;
  if (!lastPayoutReminder) {
    const pendingCount = await db.payout.count({ where: { status: { in: ["PENDING", "PROCESSING"] } } });
    if (pendingCount > 0) {
      await notifyPendingPayoutReminder();
      payoutReminders = true;
    }
  }

  // 3) Expire stale vouchers & pending bookings
  await db.voucher.updateMany({
    where: { status: "ACTIVE", expiresAt: { lt: now } },
    data: { status: "EXPIRED" },
  });
  await db.booking.updateMany({
    where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now.getTime() - 60 * 60 * 1000) } },
    data: { status: "EXPIRED" },
  });

  return { voucherReminders, payoutReminders };
}
