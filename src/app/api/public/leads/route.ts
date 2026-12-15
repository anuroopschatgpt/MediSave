import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ticketNumber } from "@/lib/ids";
import { runAutomation } from "@/lib/automations";

// POST /api/public/leads — contact form, partner leads, help requests (guest-friendly)
export async function POST(req: Request) {
  try {
    const body = await readJson<{
      kind?: string;
      name?: string;
      email?: string;
      phone?: string;
      subject?: string;
      message?: string;
      category?: string;
      bookingRef?: string;
    }>(req);

    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim().toLowerCase();
    const message = (body.message ?? "").trim();
    if (name.length < 2) return fail("Please enter your name.", 422);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Please enter a valid email address.", 422);
    if (message.length < 10) return fail("Please describe your request in at least 10 characters.", 422);

    const session = await getSessionUser();
    const kind = body.kind === "PARTNER_LEAD" ? "PARTNER_LEAD" : "SUPPORT";
    const ticket = await db.supportTicket.create({
      data: {
        ticketNo: ticketNumber(),
        userId: session?.id ?? null,
        kind,
        name,
        email,
        phone: body.phone ?? null,
        subject: (body.subject ?? (kind === "PARTNER_LEAD" ? "Partner with MediSave" : "Support request")).slice(0, 200),
        category: body.category ?? (kind === "PARTNER_LEAD" ? "PARTNER" : "OTHER"),
        message,
        bookingRef: body.bookingRef ?? null,
      },
    });

    await runAutomation({
      workflow: kind === "PARTNER_LEAD" ? "PARTNER_LEAD" : "SUPPORT_TICKET",
      entityRef: ticket.ticketNo,
      payload: { ticketNo: ticket.ticketNo, kind },
      notifications: [],
      messages: [
        {
          channel: "EMAIL",
          to: email,
          template: kind === "PARTNER_LEAD" ? "partner_lead_ack" : "support_ack",
          subject: kind === "PARTNER_LEAD" ? "Thanks for your interest in MediSave Partners" : `We received your request — ${ticket.ticketNo}`,
          body:
            kind === "PARTNER_LEAD"
              ? `Hi ${name},\n\nThanks for your interest in partnering with MediSave. Our partnerships team will reach out within 2 business days. Meanwhile, you can register directly at the partner sign-up.\n\n— MediSave Partnerships`
              : `Hi ${name},\n\nWe received your request (reference ${ticket.ticketNo}). Our support team will respond within 24–48 hours.\n\n— MediSave Support`,
        },
      ],
    });

    return ok({ ticketNo: ticket.ticketNo }, 201);
  } catch (err) {
    return handleError(err);
  }
}
