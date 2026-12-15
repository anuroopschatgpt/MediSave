import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/tickets
export async function GET(req: Request) {
  try {
    await requireRole(ROLES.ADMIN);
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const tickets = await db.supportTicket.findMany({
      where: status ? { status } : {},
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
    });
    return ok({ tickets });
  } catch (err) {
    return handleError(err);
  }
}

// PATCH /api/admin/tickets — reply / change status
export async function PATCH(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<{ id?: string; status?: string; reply?: string }>(req);
    if (!body.id) return fail("Missing ticket id.", 422);
    const ticket = await db.supportTicket.update({
      where: { id: body.id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.reply ? { reply: body.reply, repliedAt: new Date() } : {}),
      },
    });
    if (body.reply && ticket.userId) {
      await db.notification.create({
        data: {
          userId: ticket.userId,
          audience: ticket.kind === "PARTNER_LEAD" ? "AGENCY" : "CUSTOMER",
          title: `Update on ticket ${ticket.ticketNo}`,
          body: body.reply.slice(0, 300),
          type: "SYSTEM",
          link: "#/account/support",
        },
      });
    }
    await db.auditLog.create({ data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action: "TICKET_UPDATED", entityType: "SupportTicket", entityId: body.id, metaJson: JSON.stringify({ ticketNo: ticket.ticketNo, status: ticket.status }) } });
    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
