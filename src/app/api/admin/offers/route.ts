import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/offers?status=&q= — offer moderation queue
export async function GET(req: Request) {
  try {
    await requireRole(ROLES.ADMIN);
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const q = url.searchParams.get("q")?.trim() ?? "";

    const offers = await db.offer.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q ? { title: { contains: q } } : {}),
      },
      include: {
        agency: { select: { id: true, name: true, slug: true, status: true, verified: true } },
        category: { select: { name: true } },
        _count: { select: { bookings: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 120,
    });
    return ok({ offers });
  } catch (err) {
    return handleError(err);
  }
}
