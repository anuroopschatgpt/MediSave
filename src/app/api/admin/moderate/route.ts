import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES, OFFER_STATUS } from "@/lib/constants";
import { notifyAgencyStatus } from "@/lib/automations";

// POST /api/admin/moderate — all admin status transitions with audit logging
export async function POST(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<{ entityType?: string; id?: string; action?: string; reason?: string }>(req);
    const { entityType, id, action, reason } = body;
    if (!entityType || !id || !action) return fail("entityType, id and action are required.", 422);

    const audit = (act: string, eType: string, eId: string, meta: Record<string, unknown>) =>
      db.auditLog.create({
        data: {
          actorId: admin.id, actorRole: "ADMIN", actorName: admin.name,
          action: act, entityType: eType, entityId: eId, metaJson: JSON.stringify(meta),
        },
      });

    if (entityType === "AGENCY") {
      const agency = await db.agency.findUnique({ where: { id } });
      if (!agency) return fail("Agency not found.", 404);
      const owner = agency.ownerUserId ? await db.user.findUnique({ where: { id: agency.ownerUserId } }) : null;

      const map: Record<string, { status: string; audit: string; verified?: boolean; approvedAt?: Date }> = {
        approve: { status: "APPROVED", audit: "AGENCY_APPROVED", verified: true, approvedAt: new Date() },
        reject: { status: "REJECTED", audit: "AGENCY_REJECTED" },
        suspend: { status: "SUSPENDED", audit: "AGENCY_SUSPENDED" },
        request_changes: { status: "CHANGES_REQUESTED", audit: "AGENCY_CHANGES_REQUESTED" },
        reinstate: { status: "APPROVED", audit: "AGENCY_REINSTATED", verified: true, approvedAt: new Date() },
      };
      const m = map[action];
      if (!m) return fail("Unknown agency action.", 422);
      if (action === "approve" && agency.status === "APPROVED") return fail("Agency is already approved.", 409);
      if (action === "reject" && !reason) return fail("A reason is required to reject an application.", 422);

      await db.agency.update({ where: { id }, data: { status: m.status, verified: m.verified ?? agency.verified, approvedAt: m.approvedAt ?? agency.approvedAt, statusReason: reason ?? null } });
      await audit(m.audit, "Agency", id, { name: agency.name, reason });
      if (owner) await notifyAgencyStatus(agency, owner, m.status, reason);
      return ok({ success: true, status: m.status });
    }

    if (entityType === "OFFER") {
      const offer = await db.offer.findUnique({ where: { id } });
      if (!offer) return fail("Offer not found.", 404);
      if (action === "activate") {
        if (offer.expiresAt < new Date()) return fail("Cannot approve an expired offer.", 409);
        await db.offer.update({ where: { id }, data: { status: OFFER_STATUS.ACTIVE, statusReason: null } });
        await audit("OFFER_APPROVED", "Offer", id, { title: offer.title });
      } else if (action === "reject") {
        if (!reason) return fail("A reason is required to reject an offer.", 422);
        await db.offer.update({ where: { id }, data: { status: OFFER_STATUS.REJECTED, statusReason: reason } });
        await audit("OFFER_REJECTED", "Offer", id, { title: offer.title, reason });
      } else if (action === "pause") {
        await db.offer.update({ where: { id }, data: { status: OFFER_STATUS.PAUSED } });
        await audit("OFFER_PAUSED", "Offer", id, { title: offer.title });
      } else return fail("Unknown offer action.", 422);
      return ok({ success: true });
    }

    if (entityType === "DOCUMENT") {
      const doc = await db.agencyDocument.findUnique({ where: { id } });
      if (!doc) return fail("Document not found.", 404);
      if (!["approve", "reject"].includes(action)) return fail("Unknown document action.", 422);
      await db.agencyDocument.update({
        where: { id },
        data: { status: action === "approve" ? "APPROVED" : "REJECTED", reviewedAt: new Date(), notes: reason ?? null },
      });
      await audit(action === "approve" ? "DOCUMENT_APPROVED" : "DOCUMENT_REJECTED", "AgencyDocument", id, { fileName: doc.fileName, reason });
      return ok({ success: true });
    }

    return fail("Unknown entity type.", 422);
  } catch (err) {
    return handleError(err);
  }
}
