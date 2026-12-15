import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, fail, handleError, readJson } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/taxonomy — categories, cities with localities
export async function GET() {
  try {
    await requireRole(ROLES.ADMIN);
    const [categories, cities] = await Promise.all([
      db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { agencies: true } } } }),
      db.city.findMany({ orderBy: { name: "asc" }, include: { localities: { orderBy: { name: "asc" } }, _count: { select: { agencies: true } } } }),
    ]);
    return ok({ categories, cities });
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/admin/taxonomy — create category / city / locality
export async function POST(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<{ type?: string; name?: string; icon?: string; state?: string; cityId?: string }>(req);
    const name = (body.name ?? "").trim();
    if (name.length < 2) return fail("Enter a name.", 422);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const audit = (entityId: string, meta: Record<string, unknown>) =>
      db.auditLog.create({ data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action: "TAXONOMY_CREATED", entityType: body.type!, entityId, metaJson: JSON.stringify(meta) } });

    if (body.type === "CATEGORY") {
      const c = await db.category.create({ data: { name, slug, icon: body.icon ?? "stethoscope" } });
      await audit(c.id, { name });
      return ok({ category: c }, 201);
    }
    if (body.type === "CITY") {
      const c = await db.city.create({ data: { name, slug, state: body.state ?? null } });
      await audit(c.id, { name });
      return ok({ city: c }, 201);
    }
    if (body.type === "LOCALITY") {
      if (!body.cityId) return fail("Select a city for this locality.", 422);
      const l = await db.locality.create({ data: { name, slug, cityId: body.cityId } });
      await audit(l.id, { name, cityId: body.cityId });
      return ok({ locality: l }, 201);
    }
    return fail("Unknown taxonomy type.", 422);
  } catch (err) {
    return handleError(err);
  }
}

// PATCH /api/admin/taxonomy — rename / toggle active
export async function PATCH(req: Request) {
  try {
    const admin = await requireRole(ROLES.ADMIN);
    const body = await readJson<{ type?: string; id?: string; name?: string; active?: boolean; icon?: string }>(req);
    if (!body.type || !body.id) return fail("Missing type or id.", 422);
    const data: Record<string, unknown> = {};
    if (body.name) data.name = body.name.trim();
    if (body.active !== undefined) data.active = body.active;
    if (body.icon) data.icon = body.icon;

    if (body.type === "CATEGORY") await db.category.update({ where: { id: body.id }, data });
    else if (body.type === "CITY") await db.city.update({ where: { id: body.id }, data });
    else if (body.type === "LOCALITY") await db.locality.update({ where: { id: body.id }, data });
    else return fail("Unknown taxonomy type.", 422);

    await db.auditLog.create({ data: { actorId: admin.id, actorRole: "ADMIN", actorName: admin.name, action: "TAXONOMY_UPDATED", entityType: body.type, entityId: body.id, metaJson: JSON.stringify(data) } });
    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
