import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/coupons
export async function GET() {
  try {
    await requireRole(ROLES.ADMIN);
    const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });
    return ok({ coupons });
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/admin/coupons — create
export async function POST(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<{
      code?: string; type?: string; value?: number; maxDiscount?: number; minAmount?: number;
      appliesTo?: string; description?: string; validTo?: string; usageLimit?: number;
    }>(req);
    const code = (body.code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{4,20}$/.test(code)) return fail("Coupon code must be 4–20 letters/numbers.", 422);
    const type = body.type === "FLAT" ? "FLAT" : "PERCENT";
    const value = Number(body.value);
    if (!Number.isFinite(value) || value <= 0) return fail("Enter a valid discount value.", 422);
    if (type === "PERCENT" && value > 100) return fail("Percentage discount cannot exceed 100.", 422);
    const validTo = body.validTo ? new Date(body.validTo) : null;
    if (!validTo || validTo <= new Date()) return fail("Choose a future validity date.", 422);

    const coupon = await db.coupon.create({
      data: {
        code, type,
        value: type === "FLAT" ? Math.round(value * 100) : Math.round(value),
        maxDiscount: body.maxDiscount ? Math.round(body.maxDiscount * 100) : null,
        minAmount: body.minAmount ? Math.round(body.minAmount * 100) : null,
        appliesTo: ["ONLINE", "PAY_AT_AGENCY", "BOTH"].includes(body.appliesTo ?? "") ? body.appliesTo! : "BOTH",
        description: body.description ?? null,
        validTo,
        usageLimit: body.usageLimit && body.usageLimit > 0 ? body.usageLimit : null,
      },
    });
    await db.auditLog.create({ data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action: "COUPON_CREATED", entityType: "Coupon", entityId: coupon.id, metaJson: JSON.stringify({ code }) } });
    return ok({ coupon }, 201);
  } catch (err) {
    return handleError(err);
  }
}

// PATCH /api/admin/coupons — activate / deactivate
export async function PATCH(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<{ id?: string; active?: boolean }>(req);
    if (!body.id) return fail("Missing coupon id.", 422);
    const coupon = await db.coupon.update({ where: { id: body.id }, data: { active: body.active ?? false } });
    await db.auditLog.create({ data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action: body.active ? "COUPON_ACTIVATED" : "COUPON_DEACTIVATED", entityType: "Coupon", entityId: body.id, metaJson: JSON.stringify({ code: coupon.code }) } });
    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
