import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { ok, handleError } from "@/lib/api";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return ok({ user: null, agency: null, unread: 0 });

    const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
    let agency: { id: string; name: string; slug: string; status: string; verified: boolean; logoText: string | null; logoUrl: string | null; coverTheme: string } | null = null;
    if (user.role === "AGENCY" && user.agencyId) {
      const a = await db.agency.findUnique({
        where: { id: user.agencyId },
        select: { id: true, name: true, slug: true, status: true, verified: true, logoText: true, logoUrl: true, coverTheme: true },
      });
      agency = a;
    }
    // Customer's uploaded profile photo travels with the session (home greeting avatar)
    let avatarUrl: string | null = null;
    if (user.role === "CUSTOMER") {
      const cp = await db.customerProfile.findUnique({ where: { userId: user.id }, select: { avatarUrl: true } });
      avatarUrl = cp?.avatarUrl ?? null;
    }
    return ok({ user: { ...user, avatarUrl }, agency, unread });
  } catch (err) {
    return handleError(err);
  }
}
