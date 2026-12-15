import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/audit — audit log (agency/admin actions)
export async function GET(req: Request) {
  try {
    await requireRole(ROLES.ADMIN);
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const logs = await db.auditLog.findMany({
      where: q
        ? { OR: [{ action: { contains: q } }, { actorName: { contains: q } }, { entityType: { contains: q } }] }
        : {},
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return ok({ logs });
  } catch (err) {
    return handleError(err);
  }
}
