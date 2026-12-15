// Quick DB inspection: discount distribution + reviews + testimonials
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const byDiscount = await db.offer.groupBy({ by: ["discountPct"], _count: { _all: true }, orderBy: { discountPct: "asc" } });
console.log("discountPct distribution:", byDiscount.map((d) => `${d.discountPct}%×${d._count._all}`).join("  "));

const reviews = await db.review.findMany({ select: { customer: { select: { name: true } }, rating: true }, take: 60 });
console.log("\nreview authors:", reviews.map((r) => r.customer?.name ?? "?").join(", "));

const testimonials = await db.testimonial.findMany({ select: { name: true, quote: true } });
console.log("\ntestimonials:");
for (const t of testimonials) console.log(` - ${t.name} (${t.role}, ${t.city}): ${t.quote.slice(0, 80)}…`);

const agencies = await db.agency.findMany({ select: { name: true, slug: true, status: true } });
console.log("\nagencies:", agencies.map((a) => `${a.slug}[${a.status}]`).join(", "));

await db.$disconnect();
