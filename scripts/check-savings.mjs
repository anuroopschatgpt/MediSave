import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const u = await db.user.findUnique({ where: { email: "aaranya@medisave.example" } });
const bookings = await db.booking.findMany({ where: { customerId: u.id }, include: { offer: true, agency: true } });
const SAV = ["CONFIRMED","RESERVED","REDEEMED","COMPLETED"];
let total = 0;
for (const b of bookings) {
  const s = SAV.includes(b.status) ? b.originalPrice - b.finalAmount : 0;
  total += s;
  console.log(b.status, b.agency.name.slice(0,30), "|", b.offer.title.slice(0,36), "| orig", b.originalPrice/100, "fin", b.finalAmount/100, "| saved", s/100);
}
console.log("TOTAL SAVINGS: ₹" + total/100);
const fam = await db.familyMember.findMany({ where: { userId: u.id } });
console.log("Family:", fam.map(f => `${f.name} (${f.relation})`).join(", "));
const prof = await db.customerProfile.findUnique({ where: { userId: u.id } });
console.log("Profile:", prof.city, prof.age, prof.gender, prof.avatarUrl);
await db.$disconnect();
