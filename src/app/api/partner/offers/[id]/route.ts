import { db } from "@/lib/db";
import { requireAgency } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { discountPct } from "@/lib/money";
import { parseJsonArray } from "@/lib/serialize";

// PATCH /api/partner/offers/[id] — edit / pause / resume / schedule (own offers only)
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { agencyId } = await requireAgency();
    const { id } = await ctx.params;
    const offer = await db.offer.findUnique({ where: { id } });
    if (!offer || offer.agencyId !== agencyId) return fail("Offer not found.", 404);

    const body = await readJson<{
      action?: "PAUSE" | "RESUME" | "EDIT";
      title?: string; description?: string;
      originalPrice?: number; discountedPrice?: number; payRoute?: string;
      inclusions?: string[]; exclusions?: string[]; terms?: string[]; blackoutDates?: string[];
      dailyCap?: number | null; combinable?: boolean; expiresAt?: string;
    }>(req);

    if (body.action === "PAUSE") {
      if (offer.status !== "ACTIVE") return fail("Only active offers can be paused.", 409);
      await db.offer.update({ where: { id }, data: { status: "PAUSED" } });
      return ok({ success: true, status: "PAUSED" });
    }
    if (body.action === "RESUME") {
      if (offer.status !== "PAUSED" && offer.status !== "REJECTED") return fail("Only paused offers can be resumed.", 409);
      if (offer.expiresAt < new Date()) return fail("This offer has expired. Extend the expiry date to resume it.", 409);
      await db.offer.update({ where: { id }, data: { status: "ACTIVE", statusReason: null } });
      return ok({ success: true, status: "ACTIVE" });
    }

    // EDIT
    const data: Record<string, unknown> = {};
    if (body.title !== undefined) data.title = body.title.trim();
    if (body.description !== undefined) data.description = body.description.trim() || null;
    if (body.originalPrice !== undefined && body.discountedPrice !== undefined) {
      const o = Math.round(Number(body.originalPrice) * 100);
      const d = Math.round(Number(body.discountedPrice) * 100);
      if (o <= 0 || d <= 0 || d >= o) return fail("Prices must be positive and the discounted price must be lower.", 422);
      data.originalPrice = o;
      data.discountedPrice = d;
      data.discountPct = discountPct(o, d);
    }
    if (body.payRoute) {
      if (!["ONLINE", "PAY_AT_AGENCY", "BOTH"].includes(body.payRoute)) return fail("Invalid payment route.", 422);
      data.payRoute = body.payRoute;
    }
    for (const [key, jsonKey] of [["inclusions", "inclusionsJson"], ["exclusions", "exclusionsJson"], ["terms", "termsJson"], ["blackoutDates", "blackoutDatesJson"]] as const) {
      if (body[key] !== undefined) data[jsonKey] = JSON.stringify(body[key]!.map((s) => s.trim()).filter(Boolean));
    }
    if (body.dailyCap !== undefined) data.dailyCap = body.dailyCap && body.dailyCap > 0 ? body.dailyCap : null;
    if (body.combinable !== undefined) data.combinable = body.combinable;
    if (body.expiresAt) {
      const e = new Date(body.expiresAt);
      if (e <= new Date()) return fail("Choose a future expiry date.", 422);
      data.expiresAt = e;
    }
    // Edits to live offers re-enter moderation
    if (offer.status === "ACTIVE") data.status = "PENDING_REVIEW";

    await db.offer.update({ where: { id }, data });
    return ok({ success: true, note: offer.status === "ACTIVE" ? "Saved. Edited offers are re-reviewed before going live again." : "Saved." });
  } catch (err) {
    return handleError(err);
  }
}

// DELETE — pause instead of delete when bookings exist
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { agencyId } = await requireAgency();
    const { id } = await ctx.params;
    const offer = await db.offer.findUnique({ where: { id }, include: { _count: { select: { bookings: true } } } });
    if (!offer || offer.agencyId !== agencyId) return fail("Offer not found.", 404);
    if (offer._count.bookings > 0) {
      await db.offer.update({ where: { id }, data: { status: "PAUSED" } });
      return ok({ success: true, deleted: false, message: "Offer has bookings — it was paused instead of deleted." });
    }
    await db.offer.delete({ where: { id } });
    return ok({ success: true, deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
