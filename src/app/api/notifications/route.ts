import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ok, handleError, readJson } from "@/lib/api";

// GET /api/notifications — in-app inbox
export async function GET() {
  try {
    const user = await requireUser();
    const [items, unread] = await Promise.all([
      db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 }),
      db.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return ok({ notifications: items, unread });
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/notifications — mark read (all or specific ids)
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson<{ ids?: string[]; all?: boolean }>(req);
    if (body.all) {
      await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
    } else if (body.ids?.length) {
      await db.notification.updateMany({ where: { userId: user.id, id: { in: body.ids }, readAt: null }, data: { readAt: new Date() } });
    }
    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
