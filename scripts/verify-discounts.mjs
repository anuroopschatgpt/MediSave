import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const bad = await db.offer.findMany({ where: { discountPct: { gt: 20 } }, select: { title: true, discountPct: true } });
  console.log("Offers >20%:", bad.length, JSON.stringify(bad));
  const max = await db.offer.aggregate({ _max: { discountPct: true } });
  console.log("Max discountPct:", max._max.discountPct);
  const count = await db.offer.count();
  console.log("Total offers:", count);
  await db.$disconnect();
}

main();
