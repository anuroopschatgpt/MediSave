import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";
import { ROLES } from "@/lib/constants";

// GET /api/admin/customers?q= — customer & user management
export async function GET(req: Request) {
  try {
    await requireRole(ROLES.ADMIN);
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const users = await db.user.findMany({
      where: {
        role: "CUSTOMER",
        ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] } : {}),
      },
      include: { _count: { select: { bookings: true, reviews: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return ok({
      customers: users.map((u) => ({
        id: u.id, name: u.name, email: u.email, phone: u.phone, status: u.status,
        emailConsent: u.emailConsent, whatsappConsent: u.whatsappConsent,
        bookings: u._count.bookings, reviews: u._count.reviews, createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    return handleError(err);
  }
}
