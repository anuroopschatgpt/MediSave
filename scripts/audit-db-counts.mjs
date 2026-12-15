// READ-ONLY database inspection for the architecture audit.
// Only runs count/findFirst queries — never writes.
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const models = [
  "user", "session", "customerProfile", "familyMember", "category", "city",
  "locality", "agency", "agencyDocument", "service", "offer", "booking",
  "payment", "voucher", "voucherRedemption", "payout", "review", "savedItem",
  "coupon", "supportTicket", "auditLog", "notification", "automationLog",
  "messageLog", "abandonedCheckout", "contentBlock", "faq", "testimonial",
  "cityLanding", "settings",
];

const counts = {};
for (const m of models) {
  try { counts[m] = await db[m].count(); } catch { counts[m] = "n/a"; }
}
console.log("=== ROW COUNTS ===");
for (const [m, c] of Object.entries(counts)) console.log(`${m.padEnd(20)} ${c}`);

const roles = await db.user.groupBy({ by: ["role"], _count: { _all: true } });
console.log("\nusers by role:", roles.map((r) => `${r.role}=${r._count._all}`).join(", "));

const demo = await db.user.findFirst({
  where: { email: { contains: "medisave.example" } },
  select: { email: true, role: true, name: true },
});
console.log("sample demo account:", demo);

const ag = await db.agency.findMany({ select: { name: true, status: true }, take: 50 });
console.log(`\nagencies (${ag.length}):`, ag.map((a) => `${a.name}[${a.status}]`).join(", "));

await db.$disconnect();
