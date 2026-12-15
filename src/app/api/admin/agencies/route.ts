import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/agencies?status=&q= — approval queue & agency management
export async function GET(req: Request) {
  try {
    await requireRole(ROLES.ADMIN);
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const q = url.searchParams.get("q")?.trim() ?? "";

    const agencies = await db.agency.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { slug: { contains: q } }] } : {}),
      },
      include: {
        category: { select: { name: true } },
        city: { select: { name: true } },
        locality: { select: { name: true } },
        documents: true,
        _count: { select: { offers: true, bookings: true, reviews: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const owners = await db.user.findMany({
      where: { id: { in: agencies.map((a) => a.ownerUserId).filter((v): v is string => !!v) } },
      select: { id: true, email: true, name: true },
    });
    return ok({
      agencies: agencies.map((a) => ({
        ...a,
        owner: owners.find((o) => o.id === a.ownerUserId) ?? null,
      })),
    });
  } catch (err) {
    return handleError(err);
  }
}
