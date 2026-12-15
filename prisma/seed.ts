/**
 * MediSave seed — clearly marked FICTIONAL demo data.
 * No real hospitals, doctors, or medical claims. Prices/ratings are placeholders.
 * Run: bun prisma/seed.ts
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const R = (rupees: number) => Math.round(rupees * 100); // INR → paise
const days = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);
const pct = (o: number, d: number) => Math.round(((o - d) / o) * 100);

const STD_HOURS = JSON.stringify({
  mon: { open: "09:00", close: "18:00" }, tue: { open: "09:00", close: "18:00" },
  wed: { open: "09:00", close: "18:00" }, thu: { open: "09:00", close: "18:00" },
  fri: { open: "09:00", close: "18:00" }, sat: { open: "09:00", close: "17:00" },
  sun: { closed: true },
});

const LAB_HOURS = JSON.stringify({
  mon: { open: "07:00", close: "20:00" }, tue: { open: "07:00", close: "20:00" },
  wed: { open: "07:00", close: "20:00" }, thu: { open: "07:00", close: "20:00" },
  fri: { open: "07:00", close: "20:00" }, sat: { open: "07:00", close: "20:00" },
  sun: { open: "07:30", close: "13:00" },
});

function termsFor(kind: string): { inclusions: string[]; exclusions: string[]; terms: string[] } {
  const common = [
    "Valid only at the listed agency location(s) shown on the voucher.",
    "One voucher per customer per visit; cannot be combined with other offers unless stated.",
    "Carry a valid government photo ID for verification along with the voucher.",
  ];
  const map: Record<string, { inclusions: string[]; exclusions: string[] }> = {
    lab: {
      inclusions: ["Sample collection as per package", "Digital report on email/app within 24–48 hrs", "One complimentary follow-up report explanation call"],
      exclusions: ["Specialised/genetic tests not listed in inclusions", "Home collection beyond 10 km (charged separately)", "Report hard copies"],
    },
    dental: {
      inclusions: ["Consultation by registered dental practitioner", "Procedure as listed in inclusions"],
      exclusions: ["Medicines/after-care kits unless stated", "Complex surgical procedures", "Orthodontic treatments"],
    },
    eye: {
      inclusions: ["Vision assessment and eye health screening", "Consultation findings summary"],
      exclusions: ["Spectacles/lenses unless stated", "Surgical procedures", "Contact lens trials"],
    },
    physio: {
      inclusions: ["Assessment and therapy session as listed", "Take-home exercise guidance"],
      exclusions: ["Electrotherapy consumables beyond session", "Home visits unless stated", "Long-term rehab programs"],
    },
    consult: {
      inclusions: ["Consultation with in-clinic specialist", "Basic vitals check"],
      exclusions: ["Prescribed medicines and diagnostics", "Follow-up visits unless stated", "Procedure charges"],
    },
    package: {
      inclusions: ["All tests/services listed in the package", "Digital summary report"],
      exclusions: ["Additional tests advised post screening", "Hospitalisation charges", "Specialist consultations beyond package"],
    },
    homecare: {
      inclusions: ["Trained attendant/nurse visit as per duration", "Basic vitals monitoring"],
      exclusions: ["Medical equipment rental", "Medicines and consumables", "Advanced nursing procedures"],
    },
    pharmacy: {
      inclusions: ["Discount applies on scheduled medicines as per store policy"],
      exclusions: ["Baby food, nutrition supplements and surgical items", "Schedule H1 drugs requiring special clearance", "Other stacked discounts"],
    },
  };
  return { inclusions: map[kind].inclusions, exclusions: map[kind].exclusions, terms: common };
}

async function main() {
  console.log("Seeding MediSave demo data…");
  await db.auditLog.deleteMany();
  await db.automationLog.deleteMany();
  await db.messageLog.deleteMany();
  await db.notification.deleteMany();
  await db.voucherRedemption.deleteMany();
  await db.voucher.deleteMany();
  await db.payment.deleteMany();
  await db.review.deleteMany();
  await db.savedItem.deleteMany();
  await db.abandonedCheckout.deleteMany();
  await db.payout.deleteMany();
  await db.booking.deleteMany();
  await db.coupon.deleteMany();
  await db.offer.deleteMany();
  await db.service.deleteMany();
  await db.agencyDocument.deleteMany();
  await db.supportTicket.deleteMany();
  await db.testimonial.deleteMany();
  await db.faq.deleteMany();
  await db.contentBlock.deleteMany();
  await db.cityLanding.deleteMany();
  await db.familyMember.deleteMany();
  await db.agency.deleteMany();
  await db.locality.deleteMany();
  await db.city.deleteMany();
  await db.category.deleteMany();
  await db.customerProfile.deleteMany();
  await db.session.deleteMany();
  await db.user.deleteMany();
  await db.settings.deleteMany();

  // ── Settings ────────────────────────────────────────────────────────────────
  await db.settings.create({
    data: {
      key: "platform",
      valueJson: JSON.stringify({
        currency: "INR", country: "IN", taxLabel: "GST", taxPct: 0,
        commissionPct: 8, platformFeePaise: 0, bookingFeePaise: 0,
        payoutScheduleDays: 7, cancellationWindowHours: 24,
        supportEmail: "support@medisave.example", supportPhone: "+91 80000 00000",
        gatewayMode: "SANDBOX", gatewayProvider: "SANDBOX",
        requireOfferModeration: true, abandonedCheckoutEnabled: true,
      }),
    },
  });

  // ── Users ───────────────────────────────────────────────────────────────────
  const pw = {
    admin: await bcrypt.hash("Admin@123", 10),
    customer: await bcrypt.hash("Customer@123", 10),
    partner: await bcrypt.hash("Partner@123", 10),
  };

  const admin = await db.user.create({
    data: { email: "admin@medisave.example", name: "MediSave Admin", passwordHash: pw.admin, role: "ADMIN", phone: "+918000000000" },
  });

  const mkCustomer = (email: string, name: string, phone: string, city: string, extra?: { age?: number; gender?: string; avatarUrl?: string }) =>
    db.user.create({ data: { email, name, phone, passwordHash: pw.customer, role: "CUSTOMER" } }).then(async (u) => {
      await db.customerProfile.create({
        data: {
          userId: u.id, city, communication: "EMAIL",
          ...(extra?.age ? { age: extra.age } : {}),
          ...(extra?.gender ? { gender: extra.gender } : {}),
          ...(extra?.avatarUrl ? { avatarUrl: extra.avatarUrl } : {}),
        },
      });
      return u;
    });

  const priya = await mkCustomer("priya.sharma@example.com", "Priya Sharma", "+919812345670", "Bangalore");
  const rahul = await mkCustomer("rahul.verma@example.com", "Rahul Verma", "+919812345671", "Bangalore");
  const aisha = await mkCustomer("aisha.khan@example.com", "Aisha Khan", "+919812345672", "Bangalore");
  const vikram = await mkCustomer("vikram.rao@example.com", "Vikram Rao", "+919812345673", "Bangalore");
  const meera = await mkCustomer("meera.iyer@example.com", "Meera Iyer", "+919812345674", "Bangalore");
  const arjun = await mkCustomer("arjun.nair@example.com", "Arjun Nair", "+919812345675", "Bangalore");
  // Featured demo customer (storyboard screens) — customer#123 password on purpose
  const aaranya = await mkCustomer("aaranya@medisave.example", "Aaranya Sharma", "+919876543210", "Bangalore", {
    age: 28, gender: "FEMALE", avatarUrl: "/images/avatar-aaranya.png",
  });
  const demoCustomers = [priya, rahul, aisha, vikram, meera, arjun];

  // ── Categories (10 — Home grid = 8 tiles + More) ────────────────────────────
  const catData = [
    ["Doctors", "doctors", "stethoscope", "Doctor consultations & specialist clinics"],
    ["Hospitals", "hospitals", "hospital", "Multi-speciality hospital packages"],
    ["Diagnostics", "diagnostics", "microscope", "Lab tests, scans & health checkups"],
    ["Dental", "dental", "smile", "Cleaning, whitening & consultations"],
    ["Eye Care", "eye-care", "eye", "Vision tests & eye checkups"],
    ["Pharmacy", "pharmacy", "pill", "Medicine discounts & health essentials"],
    ["Physio", "physiotherapy", "activity", "Physio sessions & rehab plans"],
    ["Wellness", "wellness", "heartPulse", "Wellness centres & preventive care"],
    ["Clinics", "clinics", "userRound", "Neighbourhood clinics & family care"],
    ["Home Healthcare", "home-care", "home", "Nursing & attendant care at home"],
  ] as const;
  const cats: Record<string, string> = {};
  for (let i = 0; i < catData.length; i++) {
    const c = await db.category.create({
      data: { name: catData[i][0], slug: catData[i][1], icon: catData[i][2], blurb: catData[i][3], sortOrder: i },
    });
    cats[catData[i][1]] = c.id;
  }

  // ── Cities & localities ─────────────────────────────────────────────────────
  const mkCity = async (name: string, state: string, slug: string, localityNames: string[]) => {
    const city = await db.city.create({ data: { name, state, slug } });
    const locs: Record<string, string> = {};
    for (const l of localityNames) {
      const loc = await db.locality.create({ data: { name: l, slug: l.toLowerCase().replace(/\s+/g, "-"), cityId: city.id } });
      locs[l] = loc.id;
    }
    return { city, locs };
  };

  // Service city = Bangalore (v1 — the ONLY city MediSave operates in).
  const blr = await mkCity("Bangalore", "Karnataka", "bangalore", [
    "Koramangala", "Indiranagar", "HSR Layout", "Whitefield", "Jayanagar", "MG Road", "Malleshwaram", "Marathahalli",
  ]);

  // ── Agencies (12 — fictional) ───────────────────────────────────────────────
  type AgencySpec = {
    slug: string; name: string; legalName: string; cat: string; city: ReturnType<typeof mkCity> extends Promise<infer T> ? T : never;
    locality: string; address: string; landmark: string; pincode: string; about: string; rating: number;
    theme: string; hours: string; status?: string; verified?: boolean; partnerEmail?: string;
    billDiscountPct?: number; // predetermined walk-in discount on the entered bill amount (10 | 15 | 20)
  };

  const agencySpecs: Array<Omit<AgencySpec, "city"> & { city: any }> = [
    { slug: "apollo-clinic", name: "Apollo Clinic", legalName: "Apollo Family Health LLP", cat: "clinics", city: blr, locality: "Koramangala", address: "Plot 21, 5th Block, Koramangala", landmark: "Near Forum Mall", pincode: "560095", about: "Apollo Clinic offers everyday general physician care with experienced doctors, in-house vitals and pharmacy support. Walk-ins welcome during operating hours.", rating: 4.6, theme: "teal", hours: STD_HOURS, billDiscountPct: 15 },
    { slug: "dr-aanya-rao", name: "Dr. Aanya Rao — Diabetes Clinic", legalName: "Aanya Rao Diabetes Care Pvt. Ltd.", cat: "doctors", city: blr, locality: "Indiranagar", address: "Flat 302, 12th Main Road, Indiranagar", landmark: "Near 100 Feet Road", pincode: "560038", about: "Dr. Aanya Rao (MBBS, MD Internal Medicine) is a diabetologist with 10+ years of experience in diabetes and metabolic care, offering structured consultations and lifestyle-guided treatment plans.", rating: 4.8, theme: "emerald", hours: STD_HOURS, billDiscountPct: 20 },
    { slug: "dr-ks-mehta", name: "Dr. K.S. Mehta — Endocrinology Centre", legalName: "Mehta Endocrinology Centre", cat: "doctors", city: blr, locality: "Malleshwaram", address: "House 8, 15th Cross, Malleshwaram", landmark: "Near Mantri Square Mall", pincode: "560003", about: "Senior consultant endocrinology practice covering thyroid, diabetes and hormonal health with unhurried, evidence-based consultations.", rating: 4.7, theme: "blue", hours: STD_HOURS, billDiscountPct: 10 },
    { slug: "healthplus-diagnostics", name: "HealthPlus Diagnostics", legalName: "HealthPlus Labs Pvt. Ltd.", cat: "diagnostics", city: blr, locality: "HSR Layout", address: "Shop 4, 27th Main Road, HSR Layout", landmark: "Near HSR Club", pincode: "560102", about: "NABL-accredited diagnostics centre offering full-body health checkups, vitamin panels and home sample collection across HSR Layout and nearby areas. Digital reports within 24–48 hours.", rating: 4.6, theme: "blue", hours: LAB_HOURS, billDiscountPct: 20 },
    { slug: "lifeline-diagnostics", name: "LifeLine Diagnostics", legalName: "LifeLine Diagnostics LLP", cat: "diagnostics", city: blr, locality: "Whitefield", address: "42, ITPL Main Road, Whitefield", landmark: "Near Phoenix Marketcity", pincode: "560066", about: "NABL-accredited partner lab offering full-body health checkups, vitamin panels and home sample collection across Whitefield and nearby areas. Digital reports within 24–48 hours.", rating: 4.7, theme: "cyan", hours: LAB_HOURS, partnerEmail: "partner2@lifeline.example.com", billDiscountPct: 15 },
    { slug: "sunrise-dental-studio", name: "Sunrise Dental Studio", legalName: "Sunrise Dental Care LLP", cat: "dental", city: blr, locality: "Jayanagar", address: "7, 4th Block, Jayanagar", landmark: "Near Jayanagar 4th Block Complex", pincode: "560011", about: "A calm, modern dental studio covering preventive care, cleaning, whitening and routine dental treatments with transparent pricing.", rating: 4.8, theme: "sky", hours: STD_HOURS, billDiscountPct: 10 },
    { slug: "clearsight-eye-care", name: "ClearSight Eye Care Centre", legalName: "ClearSight Eye Institute Pvt. Ltd.", cat: "eye-care", city: blr, locality: "MG Road", address: "2, Museum Road, MG Road", landmark: "Near Trinity Metro Station", pincode: "560001", about: "Comprehensive eye examinations, dry-eye screening and vision assessments by registered optometrists and ophthalmologists.", rating: 4.5, theme: "sky", hours: STD_HOURS, billDiscountPct: 15 },
    { slug: "wellmove-physiotherapy", name: "WellMove Physiotherapy & Wellness", legalName: "WellMove Wellness Pvt. Ltd.", cat: "physiotherapy", city: blr, locality: "Marathahalli", address: "301, Outer Ring Road, Marathahalli", landmark: "Near Marathahalli Bridge", pincode: "560037", about: "Physiotherapy for posture, sports recovery and everyday aches — certified therapists, structured session plans and progress tracking.", rating: 4.6, theme: "emerald", hours: STD_HOURS, billDiscountPct: 20 },
    { slug: "mediplus-chemist", name: "MediPlus Chemist & Wellness Store", legalName: "MediPlus Retail Pvt. Ltd.", cat: "pharmacy", city: blr, locality: "Koramangala", address: "12, 80 Feet Road, Koramangala 4th Block", landmark: "Near Jyoti Nivas College", pincode: "560034", about: "Licensed neighbourhood pharmacy stocking scheduled medicines, OTC essentials and wellness products with doorstep delivery.", rating: 4.4, theme: "emerald", hours: LAB_HOURS, billDiscountPct: 10 },
    { slug: "serenecare-home-nursing", name: "SereneCare Home Nursing", legalName: "SereneCare Home Health Pvt. Ltd.", cat: "home-care", city: blr, locality: "HSR Layout", address: "9, Sector 2, HSR Layout", landmark: "Near HSR Layout Lake", pincode: "560102", about: "Background-verified attendants and nurses for elder care, post-surgery support and daily assistance — scheduled visits or day shifts.", rating: 4.7, theme: "emerald", hours: STD_HOURS, billDiscountPct: 15 },
    { slug: "harmony-multispeciality-hospital", name: "Harmony Multispeciality Hospital", legalName: "Harmony Hospitals Pvt. Ltd.", cat: "hospitals", city: blr, locality: "Whitefield", address: "5, ECC Road, Whitefield", landmark: "2 min from ITPL", pincode: "560066", about: "Multi-speciality hospital offering preventive health packages, cardiac screening and OPD consultations with transparent package pricing.", rating: 4.5, theme: "teal", hours: LAB_HOURS, billDiscountPct: 20 },
    { slug: "radiant-skin-family-clinic", name: "Radiant Skin & Family Clinic", legalName: "Radiant Health Clinics LLP", cat: "clinics", city: blr, locality: "Jayanagar", address: "23, 9th Block, Jayanagar", landmark: "Near Jayanagar Shopping Complex", pincode: "560069", about: "Dermatology and general consultations with evidence-based treatment plans. No cosmetic-surgery claims, just honest care.", rating: 4.4, theme: "rose", hours: STD_HOURS, billDiscountPct: 10 },
    { slug: "primescan-advanced-imaging", name: "PrimeScan Advanced Imaging", legalName: "PrimeScan Diagnostics Pvt. Ltd.", cat: "diagnostics", city: blr, locality: "Indiranagar", address: "A-6, 100 Feet Road, Indiranagar", landmark: "Near Indiranagar Metro Station", pincode: "560038", about: "Advanced MRI, CT and ultrasound imaging with radiologist-reviewed digital reports and convenient appointment slots.", rating: 4.6, theme: "emerald", hours: LAB_HOURS, billDiscountPct: 15 },
  ];

  const pendingSpecs: Array<Omit<AgencySpec, "city"> & { city: any }> = [
    { slug: "smilecraft-dental-care", name: "SmileCraft Dental Care", legalName: "SmileCraft Dental LLP", cat: "dental", city: blr, locality: "Marathahalli", address: "45, Outer Ring Road, Marathahalli", landmark: "Near Kalamandir Marathahalli", pincode: "560037", about: "Family dental practice seeking to join MediSave with preventive-care offers.", rating: 0, theme: "sky", hours: STD_HOURS, status: "PENDING", verified: false },
    { slug: "vitality-physio-rehab", name: "Vitality Physio & Rehab", legalName: "Vitality Rehab Pvt. Ltd.", cat: "physiotherapy", city: blr, locality: "Whitefield", address: "8, Palm Meadows Road, Whitefield", landmark: "Opposite Palm Meadows", pincode: "560066", about: "Physiotherapy and rehab centre applying to list recovery bundles on MediSave.", rating: 0, theme: "emerald", hours: STD_HOURS, status: "PENDING", verified: false },
  ];

  const agencies: Record<string, any> = {};
  const partners: Record<string, any> = {};

  let partnerIdx = 1;
  for (const spec of [...agencySpecs, ...pendingSpecs]) {
    const slugPrefix = spec.slug.split("-")[0];
    const partnerEmail = spec.partnerEmail ?? `partner${partnerIdx}@${slugPrefix}.example.com`;
    partnerIdx++;
    const partner = await db.user.create({
      data: { email: partnerEmail, name: `${spec.name} Front Desk`, phone: `+9199${String(10000000 + partnerIdx).slice(0, 8)}`, passwordHash: pw.partner, role: "AGENCY" },
    });
    const agency = await db.agency.create({
      data: {
        slug: spec.slug, name: spec.name, legalName: spec.legalName,
        categoryId: cats[spec.cat], cityId: spec.city.city.id, localityId: spec.city.locs[spec.locality],
        addressLine1: spec.address, landmark: spec.landmark, pincode: spec.pincode,
        phone: `+9180${String(40000000 + partnerIdx).slice(0, 8)}`, email: `hello@${spec.slug}.example.com`,
        about: spec.about, hoursJson: spec.hours, contactPerson: `${spec.name} Front Desk`,
        status: spec.status ?? "APPROVED", verified: spec.verified ?? true, statusReason: null,
        logoText: spec.name.split(" ").map((w) => w[0]).slice(0, 2).join(""),
        coverTheme: spec.theme, ratingAvg: spec.rating, ratingCount: spec.rating > 0 ? 20 + Math.floor(Math.random() * 60) : 0,
        payAtAgency: true, billDiscountPct: spec.billDiscountPct ?? 10, gstin: `29ABCDE1234F1Z${partnerIdx % 10}`, pan: "ABCDE1234F", regNumber: `REG-${spec.slug.toUpperCase().slice(0, 8)}-${1000 + partnerIdx}`,
        bankJson: JSON.stringify({ accountName: spec.legalName, accountNumber: `XXXXXX${1000 + partnerIdx}`, ifsc: "HDFC0000001", bankName: "HDFC Bank" }),
        ownerUserId: partner.id, approvedAt: spec.status === "PENDING" ? null : days(-90),
      },
    });
    await db.user.update({ where: { id: partner.id }, data: { agencyId: agency.id } });
    agencies[spec.slug] = agency;
    partners[spec.slug] = partner;

    // Verification documents
    await db.agencyDocument.createMany({
      data: [
        { agencyId: agency.id, type: "GST_CERT", fileName: `gst-${spec.slug}.pdf`, status: spec.status === "PENDING" ? "PENDING" : "APPROVED", reviewedAt: spec.status === "PENDING" ? null : days(-89) },
        { agencyId: agency.id, type: "REGISTRATION", fileName: `reg-${spec.slug}.pdf`, status: spec.status === "PENDING" ? "PENDING" : "APPROVED", reviewedAt: spec.status === "PENDING" ? null : days(-89) },
      ],
    });

    // Services (3–4 each, generic non-clinical descriptions)
    const svc: Record<string, Array<[string, string, number, number]>> = {
      clinics: [["General Physician Consultation", "Vitals check & consultation", R(612), 20], ["Follow-up consultation", "Short follow-up visit", R(500), 15], ["ECG (baseline)", "Resting ECG with report", R(600), 20]],
      doctors: [["Diabetes Consultation", "Specialist diabetes review", R(612), 30], ["Endocrinologist Consultation", "Thyroid & hormonal care", R(700), 30], ["Follow-up review", "Report review visit", R(450), 15]],
      diagnostics: [["Home sample collection", "Certified phlebotomist visit", R(200), 20], ["Full body checkup", "60+ parameter panel", R(3499), 120], ["Ultrasound", "Radiologist-reviewed scan", R(2200), 45]],
      dental: [["Scaling & polishing", "Ultrasonic cleaning", R(1800), 45], ["Consultation + X-ray", "Intraoral digital X-ray", R(900), 30], ["Teeth whitening", "In-clinic whitening session", R(7999), 60]],
      "eye-care": [["Comprehensive eye exam", "Refraction & eye health check", R(1200), 45], ["Dry eye screening", "Tear film assessment", R(1500), 30], ["Glaucoma screening", "IOP + fundus check", R(1600), 40]],
      physiotherapy: [["Physio session", "45-minute guided therapy", R(1400), 45], ["Posture assessment", "Movement screening & plan", R(2500), 60], ["Electrotherapy add-on", "TENS/IFT adjunct", R(500), 15]],
      pharmacy: [["Prescription fulfilment", "Scheduled medicines", R(1000), 10], ["Health devices", "BP monitors, glucometers", R(1500), 10], ["Wellness products", "OTC essentials", R(800), 10]],
      "home-care": [["Elder care visit", "4-hour trained attendant", R(1800), 240], ["Post-surgery care", "Day package", R(3500), 480], ["Nursing day shift", "12-hour certified nurse", R(2800), 720]],
      hospitals: [["Executive health checkup", "Hospital OPD package", R(5999), 240], ["Cardiac screening", "ECG + TMT + Echo", R(4500), 180], ["OPD consultation", "Specialist consultation", R(1500), 30]],
    };
    const svcList = svc[spec.cat] ?? svc.clinics;
    for (let i = 0; i < svcList.length; i++) {
      const s = svcList[i];
      await db.service.create({
        data: { agencyId: agency.id, name: s[0] as string, description: s[1] as string, priceFrom: s[2] as number, durationMin: s[3] as number, sortOrder: i },
      });
    }
  }

  // ── Offers ──────────────────────────────────────────────────────────────────
  type OfferSpec = { agency: string; title: string; kind: string; o: number; d: number; route: "ONLINE" | "PAY_AT_AGENCY" | "BOTH"; expDays: number; dailyCap?: number; blackout?: boolean; combinable?: boolean; desc?: string; pct?: number };
  // Discount policy: ONLY 10% / 15% / 20% — never above 20% — applied on the bill amount.
  const OFFER_PCTS = [20, 10, 15, 20, 15, 10, 20, 15, 10, 20, 15, 10];
  let pctCursor = 0;
  const offerSpecs: OfferSpec[] = [
    { agency: "apollo-clinic", title: "General Physician Consultation", kind: "consult", o: 612, d: 490, route: "BOTH", expDays: 45, desc: "Consultation with an experienced general physician, including vitals check." },
    { agency: "apollo-clinic", title: "Diabetes Screening Package", kind: "package", o: 2199, d: 1499, route: "PAY_AT_AGENCY", expDays: 60, desc: "Blood sugar (F/PP), HbA1c and physician review of results." },
    { agency: "apollo-clinic", title: "Annual Family Health Membership", kind: "package", o: 4999, d: 3499, route: "ONLINE", expDays: 90, desc: "4 consultations + 2 basic panels across the year for one member." },

    { agency: "dr-aanya-rao", title: "Diabetes Specialist Consultation", kind: "consult", o: 612, d: 490, route: "BOTH", expDays: 60, desc: "Structured diabetes consultation with Dr. Aanya Rao (MBBS, MD Internal Medicine) — review of sugars, medication plan and lifestyle guidance." },
    { agency: "dr-ks-mehta", title: "Endocrinologist Consultation", kind: "consult", o: 700, d: 560, route: "BOTH", expDays: 60, desc: "Thyroid, diabetes and hormonal health consultation with a senior consultant endocrinologist." },

    { agency: "healthplus-diagnostics", title: "Full Body Health Checkup", kind: "lab", o: 5582, d: 3349, route: "BOTH", expDays: 60, dailyCap: 15, desc: "CBC, lipid, liver, kidney, thyroid, sugar, vitamins & urine — 60+ parameters with digital report." },
    { agency: "healthplus-diagnostics", title: "HbA1c Test", kind: "lab", o: 570, d: 399, route: "BOTH", expDays: 45, dailyCap: 20, desc: "3-month average blood sugar (glycated haemoglobin) with home sample collection." },
    { agency: "healthplus-diagnostics", title: "Thyroid Profile Complete", kind: "lab", o: 998, d: 799, route: "BOTH", expDays: 45, desc: "TSH, T3 and T4 profile walked in at the centre or via home collection." },

    { agency: "lifeline-diagnostics", title: "Vitamin D & B12 Combo Panel", kind: "lab", o: 1899, d: 1099, route: "ONLINE", expDays: 45, dailyCap: 10, desc: "Popular deficiency panel with home sample collection in serviceable areas." },
    { agency: "lifeline-diagnostics", title: "Fever Panel with Home Collection", kind: "lab", o: 1499, d: 999, route: "BOTH", expDays: 45, blackout: true, desc: "CBC, dengue NS1/malaria, urine & CRP — home sample collection included." },

    { agency: "sunrise-dental-studio", title: "Dental Cleaning & Polishing (Scaling)", kind: "dental", o: 1800, d: 999, route: "BOTH", expDays: 60, desc: "Ultrasonic scaling and polishing with a post-clean fluoride rinse." },
    { agency: "sunrise-dental-studio", title: "Consultation + Digital X-Ray", kind: "dental", o: 900, d: 299, route: "PAY_AT_AGENCY", expDays: 30, desc: "Dental consultation with one intraoral digital X-ray." },
    { agency: "sunrise-dental-studio", title: "In-Clinic Teeth Whitening (Basic)", kind: "dental", o: 7999, d: 4999, route: "ONLINE", expDays: 60, dailyCap: 3, desc: "Single-session in-clinic whitening; shade outcomes vary by individual." },

    { agency: "clearsight-eye-care", title: "Comprehensive Eye Examination", kind: "eye", o: 1200, d: 599, route: "BOTH", expDays: 60, desc: "Refraction, slit-lamp and eye-pressure screening." },
    { agency: "clearsight-eye-care", title: "Dry Eye Screening", kind: "eye", o: 1500, d: 999, route: "ONLINE", expDays: 45, desc: "Tear-film assessment with specialist recommendations." },
    { agency: "clearsight-eye-care", title: "Computer Vision Syndrome Assessment", kind: "eye", o: 1000, d: 649, route: "PAY_AT_AGENCY", expDays: 45, desc: "Screen-focused eye strain assessment with guidance plan." },

    { agency: "wellmove-physiotherapy", title: "Physiotherapy Session (45 min)", kind: "physio", o: 1400, d: 899, route: "BOTH", expDays: 45, desc: "Assessment + guided therapy session with a certified physiotherapist." },
    { agency: "wellmove-physiotherapy", title: "Posture Assessment & 4-Week Plan", kind: "physio", o: 2500, d: 1499, route: "PAY_AT_AGENCY", expDays: 60, desc: "Movement screening with a structured 4-week home + clinic plan." },
    { agency: "wellmove-physiotherapy", title: "5-Session Physiotherapy Bundle", kind: "physio", o: 7000, d: 4499, route: "ONLINE", expDays: 90, dailyCap: 5, desc: "Bundle of five 45-minute sessions, usable across 90 days." },

    { agency: "mediplus-chemist", title: "15% OFF on Scheduled Medicines (up to ₹200)", kind: "pharmacy", o: 1333, d: 1133, route: "BOTH", expDays: 45, combinable: false, desc: "Save 15% on your medicine bill, capped at ₹200 per transaction." },
    { agency: "mediplus-chemist", title: "Accu-Chek Test Strips (50 strips)", kind: "pharmacy", o: 776, d: 699, route: "BOTH", expDays: 60, desc: "Glucometer test strips for routine blood-sugar monitoring at home." },
    { agency: "mediplus-chemist", title: "Multivitamin Tablets (60 tabs)", kind: "pharmacy", o: 352, d: 299, route: "BOTH", expDays: 60, desc: "Daily multivitamin supplement pack — one tablet a day." },
    { agency: "mediplus-chemist", title: "Vitamin D3 Capsules (60 caps)", kind: "pharmacy", o: 499, d: 399, route: "BOTH", expDays: 60, desc: "Weekly vitamin D3 supplement capsules for bone & immune health." },
    { agency: "mediplus-chemist", title: "BP + Sugar Quick Check Combo", kind: "pharmacy", o: 499, d: 299, route: "PAY_AT_AGENCY", expDays: 30, desc: "In-store blood pressure and blood sugar quick checks." },
    { agency: "mediplus-chemist", title: "First Month Medicine Subscription Discount", kind: "pharmacy", o: 1000, d: 799, route: "ONLINE", expDays: 60, desc: "Flat discount on the first month of a monthly medicine plan." },

    { agency: "serenecare-home-nursing", title: "Elder Care Visit (4 Hours)", kind: "homecare", o: 1800, d: 1299, route: "BOTH", expDays: 60, desc: "Trained attendant for companionship, mobility and daily-activity support." },
    { agency: "serenecare-home-nursing", title: "Post-Surgery Home Care — Day Package", kind: "homecare", o: 3500, d: 2799, route: "PAY_AT_AGENCY", expDays: 60, desc: "Day-care support package with vitals monitoring at home." },
    { agency: "serenecare-home-nursing", title: "Nursing Attendant — 12-hr Day Shift", kind: "homecare", o: 2800, d: 2199, route: "ONLINE", expDays: 45, dailyCap: 8, desc: "Certified attendant for a full 12-hour day shift." },

    { agency: "harmony-multispeciality-hospital", title: "Executive Health Checkup", kind: "package", o: 5999, d: 3999, route: "BOTH", expDays: 60, dailyCap: 10, desc: "Hospital OPD screening package with physician summary." },
    { agency: "harmony-multispeciality-hospital", title: "Cardiac Screening (ECG + TMT + Echo)", kind: "package", o: 4500, d: 2999, route: "ONLINE", expDays: 60, desc: "Baseline cardiac screening bundle; doctor review of results included." },
    { agency: "harmony-multispeciality-hospital", title: "Physiotherapy OPD Session", kind: "physio", o: 1200, d: 799, route: "PAY_AT_AGENCY", expDays: 45, desc: "OPD physiotherapy session at the hospital rehab wing." },
    { agency: "harmony-multispeciality-hospital", title: "Dermatology Consultation", kind: "consult", o: 1500, d: 999, route: "BOTH", expDays: 45, desc: "Skin consultation with a treatment plan; medicines extra." },

    { agency: "radiant-skin-family-clinic", title: "Dermatology Consultation", kind: "consult", o: 1200, d: 699, route: "BOTH", expDays: 45, desc: "Consultation with a registered dermatologist." },
    { agency: "radiant-skin-family-clinic", title: "Skin Hydration Treatment", kind: "consult", o: 3500, d: 2299, route: "ONLINE", expDays: 60, dailyCap: 4, desc: "Clinic-based hydrating treatment session; results vary by skin type." },
    { agency: "radiant-skin-family-clinic", title: "Family Health Check (2 Adults)", kind: "package", o: 2999, d: 1999, route: "PAY_AT_AGENCY", expDays: 60, desc: "Basic panel for two adults with physician review." },

    { agency: "primescan-advanced-imaging", title: "MRI Scan — Single Region", kind: "package", o: 8000, d: 5499, route: "BOTH", expDays: 60, dailyCap: 5, desc: "1.5T MRI for one anatomical region; radiologist-reviewed report." },
    { agency: "primescan-advanced-imaging", title: "CT Scan — Chest", kind: "package", o: 4500, d: 3199, route: "ONLINE", expDays: 45, dailyCap: 5, desc: "Chest CT with digital report and films link." },
    { agency: "primescan-advanced-imaging", title: "Ultrasound — Whole Abdomen", kind: "package", o: 2200, d: 1499, route: "PAY_AT_AGENCY", expDays: 45, desc: "Whole-abdomen ultrasound by senior radiologist." },
    { agency: "primescan-advanced-imaging", title: "X-Ray — Chest PA", kind: "package", o: 800, d: 499, route: "BOTH", expDays: 90, desc: "Chest X-ray PA view with digital report." },
  ];

  const offers: Record<number, any[]> = {};
  for (const spec of offerSpecs) {
    const agency = agencies[spec.agency];
    const t = termsFor(spec.kind);
    // Recompute the discounted price from policy: pct ∈ {10,15,20} on the bill amount.
    const pctVal = spec.pct ?? OFFER_PCTS[pctCursor++ % OFFER_PCTS.length];
    const dRupees = Math.max(1, Math.round((spec.o * (100 - pctVal)) / 100));
    const offer = await db.offer.create({
      data: {
        agencyId: agency.id, categoryId: agency.categoryId,
        title: spec.title, description: spec.desc,
        originalPrice: R(spec.o), discountedPrice: R(dRupees), discountPct: pctVal,
        payRoute: spec.route,
        inclusionsJson: JSON.stringify(t.inclusions),
        exclusionsJson: JSON.stringify(t.exclusions),
        termsJson: JSON.stringify(t.terms),
        blackoutDatesJson: spec.blackout ? JSON.stringify(["2026-10-02", "2026-10-21", "2026-11-01"]) : null,
        dailyCap: spec.dailyCap ?? null,
        combinable: spec.combinable ?? false,
        expiresAt: days(spec.expDays),
        status: "ACTIVE",
      },
    });
    (offers[spec.agency] ||= []).push(offer);
  }

  // ── Demo bookings (both payment paths) ──────────────────────────────────────
  const ll = agencies["lifeline-diagnostics"];
  const sd = agencies["sunrise-dental-studio"];
  const cs = agencies["clearsight-eye-care"];
  const wm = agencies["wellmove-physiotherapy"];

  async function seedBooking(opts: {
    customer: any; agency: any; offer: any; payRoute: "ONLINE" | "PAY_AT_AGENCY";
    status: string; paymentStatus: string; daysAgo: number; review?: { rating: number; title: string; comment: string };
    redeemed?: boolean;
    origRupees?: number; finRupees?: number; // price overrides (demo history — savings math)
    visitInDays?: number; // future visit slot for upcoming bookings
  }) {
    const orig = opts.origRupees ? R(opts.origRupees) : opts.offer.originalPrice;
    const fin = opts.finRupees ? R(opts.finRupees) : opts.offer.discountedPrice;
    const b = await db.booking.create({
      data: {
        reference: `MSB-${String(Math.floor(Math.random() * 900000) + 100000)}`,
        customerId: opts.customer.id, agencyId: opts.agency.id, offerId: opts.offer.id,
        payRoute: opts.payRoute, status: opts.status, paymentStatus: opts.paymentStatus,
        customerName: opts.customer.name, customerPhone: opts.customer.phone!, customerEmail: opts.customer.email,
        visitDate: opts.visitInDays ? days(opts.visitInDays) : null,
        originalPrice: orig, discountAmount: orig - fin,
        finalAmount: fin,
        totalCharged: opts.payRoute === "ONLINE" ? fin : 0,
        commissionPct: 8,
        commissionAmount: opts.payRoute === "ONLINE" ? Math.round(fin * 0.08) : 0,
        settlementAmount: opts.payRoute === "ONLINE" ? fin - Math.round(fin * 0.08) : 0,
        createdAt: days(-opts.daysAgo),
        redeemedAt: opts.redeemed ? days(-opts.daysAgo - 1) : null,
        completedAt: opts.status === "COMPLETED" ? days(-opts.daysAgo - 1) : null,
      },
    });
    if (opts.status !== "CANCELLED" && opts.status !== "EXPIRED") {
      await db.voucher.create({
        data: {
          bookingId: b.id,
          code: `MS-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
          qrPayload: `MEDISAVE|${b.reference}`,
          expiresAt: opts.offer.expiresAt,
          status: opts.redeemed ? "REDEEMED" : "ACTIVE",
          redeemedAt: opts.redeemed ? days(-opts.daysAgo - 1) : null,
        },
      });
    }
    if (opts.payRoute === "ONLINE" && opts.paymentStatus !== "PENDING") {
      await db.payment.create({
        data: {
          bookingId: b.id, gateway: "SANDBOX", gatewayOrderId: `order_seed_${b.reference}`, gatewayPaymentId: `pay_seed_${b.reference}`,
          amount: b.totalCharged, status: opts.paymentStatus === "REFUNDED" ? "REFUNDED" : "SUCCESS",
          method: "UPI", completedAt: days(-opts.daysAgo),
        },
      });
    }
    if (opts.review) {
      await db.review.create({
        data: {
          bookingId: b.id, agencyId: opts.agency.id, customerId: opts.customer.id,
          rating: opts.review.rating, title: opts.review.title, comment: opts.review.comment, createdAt: days(-opts.daysAgo - 1),
        },
      });
    }
    return b;
  }

  // Priya — Bangalore
  const b1 = await seedBooking({ customer: priya, agency: ll, offer: offers["lifeline-diagnostics"][0], payRoute: "ONLINE", status: "CONFIRMED", paymentStatus: "PAID_ONLINE", daysAgo: 2 });
  await seedBooking({ customer: priya, agency: sd, offer: offers["sunrise-dental-studio"][0], payRoute: "PAY_AT_AGENCY", status: "RESERVED", paymentStatus: "PAY_AT_AGENCY", daysAgo: 1 });
  await seedBooking({ customer: priya, agency: cs, offer: offers["clearsight-eye-care"][0], payRoute: "ONLINE", status: "COMPLETED", paymentStatus: "PAID_ONLINE", daysAgo: 20, redeemed: true, review: { rating: 5, title: "Smooth and professional", comment: "Booked through MediSave, showed the voucher, and the exam was done in 30 minutes. Clear pricing with no surprises." } });
  await seedBooking({ customer: priya, agency: agencies["apollo-clinic"], offer: offers["apollo-clinic"][0], payRoute: "PAY_AT_AGENCY", status: "CANCELLED", paymentStatus: "PAY_AT_AGENCY", daysAgo: 8 });
  // Rahul — Bangalore
  const b2 = await seedBooking({ customer: rahul, agency: wm, offer: offers["wellmove-physiotherapy"][0], payRoute: "ONLINE", status: "CONFIRMED", paymentStatus: "PAID_ONLINE", daysAgo: 1 });
  await seedBooking({ customer: rahul, agency: agencies["mediplus-chemist"], offer: offers["mediplus-chemist"][0], payRoute: "ONLINE", status: "REDEEMED", paymentStatus: "PAID_ONLINE", daysAgo: 15, redeemed: true, review: { rating: 4, title: "Handy discount", comment: "Redeemed the medicine discount without issues. Wish the cap was higher, but good value." } });

  // ── Aaranya Sharma — featured demo customer (storyboard data) ───────────
  // Past completed bookings whose savings sum EXACTLY ₹4,250:
  //   300 + 750 + 150 + 800 + 1250 + 1000 = 4250
  const ar = agencies["dr-aanya-rao"];
  const hp = agencies["healthplus-diagnostics"];
  await seedBooking({ customer: aaranya, agency: agencies["apollo-clinic"], offer: offers["apollo-clinic"][0], payRoute: "ONLINE", status: "COMPLETED", paymentStatus: "PAID_ONLINE", daysAgo: 33, origRupees: 790, finRupees: 490, redeemed: true, review: { rating: 5, title: "Doctor Consultation saved ₹300", comment: "Consultation went smoothly and the discount applied exactly as shown." } });
  await seedBooking({ customer: aaranya, agency: hp, offer: offers["healthplus-diagnostics"][0], payRoute: "ONLINE", status: "COMPLETED", paymentStatus: "PAID_ONLINE", daysAgo: 27, origRupees: 4099, finRupees: 3349, redeemed: true, review: { rating: 5, title: "Health checkup saved ₹750", comment: "Full body panel at a great price — reports arrived on time." } });
  await seedBooking({ customer: aaranya, agency: agencies["mediplus-chemist"], offer: offers["mediplus-chemist"][1], payRoute: "ONLINE", status: "COMPLETED", paymentStatus: "PAID_ONLINE", daysAgo: 21, origRupees: 849, finRupees: 699, redeemed: true });
  await seedBooking({ customer: aaranya, agency: cs, offer: offers["clearsight-eye-care"][0], payRoute: "PAY_AT_AGENCY", status: "COMPLETED", paymentStatus: "PAY_AT_AGENCY", daysAgo: 17, origRupees: 1399, finRupees: 599, redeemed: true });
  await seedBooking({ customer: aaranya, agency: sd, offer: offers["sunrise-dental-studio"][0], payRoute: "ONLINE", status: "COMPLETED", paymentStatus: "PAID_ONLINE", daysAgo: 13, origRupees: 2249, finRupees: 999, redeemed: true, review: { rating: 4, title: "Dental cleaning saved ₹1,250", comment: "Gentle, thorough cleaning. Voucher redemption took seconds." } });
  await seedBooking({ customer: aaranya, agency: ll, offer: offers["lifeline-diagnostics"].find((o) => o.title.includes("Fever"))!, payRoute: "PAY_AT_AGENCY", status: "COMPLETED", paymentStatus: "PAY_AT_AGENCY", daysAgo: 6, origRupees: 1649, finRupees: 649, redeemed: true });
  // Two upcoming confirmed bookings (storyboard: diabetes consult + full body checkup).
  // Price-neutral (orig == fin) so the featured savings hero stays EXACTLY ₹4,250 —
  // the client-side savings derivation counts CONFIRMED bookings too.
  await seedBooking({ customer: aaranya, agency: ar, offer: offers["dr-aanya-rao"][0], payRoute: "ONLINE", status: "CONFIRMED", paymentStatus: "PAID_ONLINE", daysAgo: 1, visitInDays: 4, origRupees: 490, finRupees: 490 });
  await seedBooking({ customer: aaranya, agency: hp, offer: offers["healthplus-diagnostics"][1], payRoute: "PAY_AT_AGENCY", status: "CONFIRMED", paymentStatus: "PAY_AT_AGENCY", daysAgo: 1, visitInDays: 9, origRupees: 399, finRupees: 399 });
  // Family members (storyboard S20)
  await db.familyMember.createMany({
    data: [
      { userId: aaranya.id, name: "Rahul Sharma", relation: "Spouse", sortOrder: 1 },
      { userId: aaranya.id, name: "Aarav Sharma", relation: "Son", sortOrder: 2 },
    ],
  });
  await db.savedItem.createMany({
    data: [
      { customerId: aaranya.id, type: "AGENCY", agencyId: ar.id },
      { customerId: aaranya.id, type: "OFFER", offerId: offers["healthplus-diagnostics"][0].id },
    ],
  });
  // Others — history & ratings
  const reviewPool: Array<[number, string, string]> = [
    [5, "Great experience", "Offer matched exactly as listed. Staff verified the voucher politely."],
    [4, "Good value", "Saved a decent amount on the package. Would use MediSave again."],
    [5, "Very convenient", "Booking to redemption was seamless. Reports came on time."],
    [4, "Clean facility", "Professional staff and clear pricing. No hidden charges."],
    [5, "Highly recommended", "Easy booking and the team honoured every inclusion listed."],
    [4, "Smooth visit", "Showed the voucher code and was done quickly."],
  ];
  let rv = 0;
  for (const slug of Object.keys(agencies)) {
    const agency = agencies[slug];
    const agOffers = offers[slug];
    if (!agOffers || agOffers.length === 0 || agency.status !== "APPROVED") continue;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const cust = demoCustomers[(rv + i) % demoCustomers.length];
      const r = reviewPool[rv % reviewPool.length];
      rv++;
      await seedBooking({
        customer: cust, agency, offer: agOffers[i % agOffers.length],
        payRoute: i % 2 === 0 ? "ONLINE" : "PAY_AT_AGENCY",
        status: "COMPLETED", paymentStatus: i % 2 === 0 ? "PAID_ONLINE" : "PAY_AT_AGENCY",
        daysAgo: 25 + Math.floor(Math.random() * 40), redeemed: true,
        review: { rating: r[0], title: r[1], comment: r[2] },
      });
    }
  }

  // ── Payouts ─────────────────────────────────────────────────────────────────
  const redeemedOnline = await db.booking.findMany({
    where: { agencyId: ll.id, payRoute: "ONLINE", status: { in: ["REDEEMED", "COMPLETED"] }, payoutId: null },
  });
  if (redeemedOnline.length > 0) {
    const gross = redeemedOnline.reduce((s, b) => s + b.settlementAmount, 0);
    const commission = redeemedOnline.reduce((s, b) => s + b.commissionAmount, 0);
    await db.payout.create({
      data: {
        agencyId: ll.id, reference: `MSP-${Math.floor(Math.random() * 900000) + 100000}`,
        grossAmount: gross, commissionAmount: commission, tdsAmount: 0, netAmount: gross,
        status: "PENDING", scheduledDate: days(3),
        periodStart: days(-30), periodEnd: days(-2),
        bookings: { connect: redeemedOnline.map((b) => ({ id: b.id })) },
      },
    });
  }

  // ── Coupons ─────────────────────────────────────────────────────────────────
  await db.coupon.createMany({
    data: [
      { code: "MEDI10", type: "PERCENT", value: 10, maxDiscount: R(200), appliesTo: "BOTH", description: "10% off (max ₹200)", validTo: days(30), usageLimit: 1000 },
      { code: "FIRST100", type: "FLAT", value: R(100), minAmount: R(500), appliesTo: "ONLINE", description: "₹100 off first online booking (min ₹500)", validTo: days(60), usageLimit: 500 },
      { code: "LAB50", type: "FLAT", value: R(50), minAmount: R(300), appliesTo: "PAY_AT_AGENCY", description: "₹50 off lab reservations (min ₹300)", validTo: days(45), usageLimit: 300 },
    ],
  });

  // ── Support tickets ─────────────────────────────────────────────────────────
  await db.supportTicket.createMany({
    data: [
      { ticketNo: "MST-100001", userId: rahul.id, kind: "SUPPORT", name: "Rahul Verma", email: rahul.email, subject: "Can I reschedule my physio session?", category: "BOOKING", message: "I may not make it this Saturday. Can I visit on Sunday instead?", status: "OPEN", bookingRef: b2.reference },
      { ticketNo: "MST-100002", kind: "PARTNER_LEAD", name: "Rohit Malhotra", email: "rohit.m@example.com", phone: "+919812345699", subject: "Want to list our diagnostics centre", category: "PARTNER", message: "We run a diagnostics centre in Whitefield, Bangalore and would like to join MediSave.", status: "OPEN" },
      { ticketNo: "MST-100003", userId: priya.id, kind: "SUPPORT", name: "Priya Sharma", email: priya.email, subject: "Voucher code not showing", category: "ACCOUNT", message: "Fixed after re-login. Thank you.", status: "RESOLVED", reply: "This was resolved by signing out and back in.", repliedAt: days(-3) },
    ],
  });

  // ── CMS content ─────────────────────────────────────────────────────────────
  await db.contentBlock.createMany({
    data: [
      { key: "hero", title: "Hero", bodyJson: JSON.stringify({
        badge: "Verified healthcare partners across India",
        headline: "Save on everyday healthcare, without the fine print",
        sub: "Discover genuine discounts at verified clinics, labs, hospitals, pharmacies and wellness centres near you. Book in minutes — pay online or at the agency.",
        searchPlaceholder: "Search clinics, labs, pharmacies, and health offers",
        cta: "Explore discounts",
      }) },
      { key: "how_it_works", title: "How MediSave works", bodyJson: JSON.stringify({ steps: [
        { n: 1, title: "Discover a health offer", body: "Search verified agencies near you, compare genuine discounts and read clear terms before you book." },
        { n: 2, title: "Choose how to pay", body: "Pay securely through MediSave, or reserve the offer and pay directly at the agency — your choice." },
        { n: 3, title: "Show your voucher at the agency", body: "Show your unique voucher code at the counter. The agency verifies and marks it redeemed." },
      ] }) },
      { key: "trust_strip", title: "Trust strip", bodyJson: JSON.stringify({ items: [
        { icon: "shield-check", title: "Verified partners", body: "Every agency is reviewed and verified before going live." },
        { icon: "file-text", title: "Transparent terms", body: "Discounts clearly state exclusions, expiry and conditions." },
        { icon: "lock", title: "Secure payment", body: "Online payments processed through a secure gateway." },
        { icon: "wallet", title: "Pay-at-agency option", body: "Reserve now and pay the agency directly when you visit." },
      ] }) },
      { key: "partner_banner", title: "Partner with MediSave", bodyJson: JSON.stringify({
        headline: "Partner with MediSave",
        sub: "Fill empty slots, reach new patients and get discovered by thousands searching for healthcare offers in your city.",
        cta: "Become a partner",
      }) },
    ],
  });

  await db.testimonial.createMany({
    data: [
      { name: "Ananya S.", role: "Customer", city: "Bangalore", quote: "I saved ₹1,500 on a full-body checkup at a lab near me. The terms were clear and the voucher worked instantly.", rating: 5, sortOrder: 1 },
      { name: "Farhan K.", role: "Customer", city: "Bangalore", quote: "The pay-at-agency option is what sold me. I reserved the offer and paid at the clinic directly.", rating: 5, sortOrder: 2 },
      { name: "Dr. Kavita R.", role: "Partner (demo)", city: "Bangalore", quote: "As a clinic partner, the dashboard makes it easy to manage offers and validate vouchers at the front desk.", rating: 4, sortOrder: 3 },
    ],
  });

  await db.faq.createMany({
    data: [
      { question: "What is MediSave?", answer: "MediSave is a discount discovery and booking platform for verified healthcare service providers — clinics, diagnostic labs, hospitals, dental and eye-care centres, pharmacies, physiotherapy and home healthcare providers. You browse genuine offers, book, and choose to pay online through MediSave or directly at the agency.", audience: "CUSTOMER", sortOrder: 1 },
      { question: "Does MediSave provide medical advice?", answer: "No. MediSave does not provide medical advice, diagnosis, consultation or emergency services. It only helps you discover discounts at verified providers. For emergencies, contact your local emergency service immediately.", audience: "CUSTOMER", sortOrder: 2 },
      { question: "How does “Pay at agency” work?", answer: "Choose an offer marked “Pay at agency”, reserve it, and show your voucher at the counter. You pay the discounted amount directly to the agency — MediSave does not collect that payment.", audience: "CUSTOMER", sortOrder: 3 },
      { question: "Can I cancel a booking?", answer: "Yes, subject to the cancellation window shown on each offer. Online payments are eligible for refunds as per policy; pay-at-agency reservations are cancellations only, since MediSave does not collect the agency payment.", audience: "CUSTOMER", sortOrder: 4 },
      { question: "Are the offers always available?", answer: "Offers have expiry dates, daily redemption caps and may have blackout dates. Always check the offer terms before booking.", audience: "CUSTOMER", sortOrder: 5 },
      { question: "How do I get a refund?", answer: "For eligible online bookings cancelled within the policy window, refunds are initiated to the original payment method and typically reflect in 5–7 business days. You can track status in My Bookings.", audience: "CUSTOMER", sortOrder: 6 },
      { question: "How do agencies join MediSave?", answer: "Register as an agency partner, complete your profile with business details and verification documents, and submit for approval. Once approved, you can create offers and start receiving bookings.", audience: "PARTNER", sortOrder: 1 },
      { question: "When do I receive payouts?", answer: "Online bookings are settled to your pending balance after platform commission. Payouts are released as per the configured payout schedule (default: every 7 days after redemption).", audience: "PARTNER", sortOrder: 2 },
    ],
  });

  // City landing pages (CMS)
  await db.cityLanding.createMany({
    data: [
      { slug: "diagnostic-discounts-in-bangalore", cityId: blr.city.id, headline: "Diagnostic discounts in Bangalore", subtext: "Verified labs and imaging centres across Koramangala, Indiranagar, Whitefield and more — with clear, capped discounts.", metaTitle: "Diagnostic Test Discounts in Bangalore | MediSave", metaDescription: "Compare verified diagnostic and lab offers in Bangalore. Transparent pricing, verified partners, pay online or at the centre." },
      { slug: "dental-offers-in-bangalore", cityId: blr.city.id, headline: "Dental offers in Bangalore", subtext: "Cleaning, consultations and whitening at verified dental studios across Bangalore — with published expiry dates and terms.", metaTitle: "Dental Discounts in Bangalore | MediSave", metaDescription: "Discover dental offers at verified clinics in Bangalore. Transparent terms, verified partners, pay at clinic option available." },
      { slug: "health-checkups-in-bangalore", cityId: blr.city.id, headline: "Health checkup offers in Bangalore", subtext: "Preventive health packages at verified hospitals and labs in Bangalore.", metaTitle: "Health Checkup Discounts in Bangalore | MediSave", metaDescription: "Verified health checkup offers in Bangalore with clear terms and pay-at-agency options." },
    ],
  });

  // ── Automations / notifications demo trail ──────────────────────────────────
  await db.notification.createMany({
    data: [
      { userId: priya.id, audience: "CUSTOMER", title: "Booking confirmed — voucher ready", body: `Your booking ${b1.reference} at LifeLine Diagnostics is confirmed. Show your voucher before the offer expires.`, type: "BOOKING", link: `#/booking/${b1.reference}` },
      { userId: admin.id, audience: "ADMIN", title: "2 agency applications awaiting review", body: "SmileCraft Dental Care and Vitality Physio & Rehab submitted applications.", type: "AGENCY", link: "#/admin/agencies" },
      { userId: partners["lifeline-diagnostics"].id, audience: "AGENCY", title: "Payout scheduled", body: "Your settlement is queued for release as per the 7-day payout schedule.", type: "PAYOUT", link: "#/partner/payouts" },
    ],
  });

  await db.auditLog.createMany({
    data: [
      { actorId: admin.id, actorRole: "ADMIN", actorName: "MediSave Admin", action: "AGENCY_APPROVED", entityType: "Agency", entityId: agencies["lifeline-diagnostics"].id, metaJson: JSON.stringify({ name: "LifeLine Diagnostics" }), createdAt: days(-88) },
      { actorId: admin.id, actorRole: "ADMIN", actorName: "MediSave Admin", action: "AGENCY_APPROVED", entityType: "Agency", entityId: agencies["primescan-advanced-imaging"].id, metaJson: JSON.stringify({ name: "PrimeScan Advanced Imaging" }), createdAt: days(-80) },
      { actorId: admin.id, actorRole: "ADMIN", actorName: "MediSave Admin", action: "SETTINGS_UPDATED", entityType: "Settings", entityId: "platform", metaJson: JSON.stringify({ commissionPct: 8 }), createdAt: days(-60) },
    ],
  });

  await db.abandonedCheckout.create({
    data: { offerId: offers["lifeline-diagnostics"][1].id, name: "Kabir S.", email: "kabir.s@example.com", phone: "+919812345688", stepReached: 3, consent: true, createdAt: days(-1) },
  });

  await db.savedItem.createMany({
    data: [
      { customerId: priya.id, type: "AGENCY", agencyId: ll.id },
      { customerId: priya.id, type: "OFFER", offerId: offers["primescan-advanced-imaging"][0].id },
      { customerId: rahul.id, type: "AGENCY", agencyId: wm.id },
    ],
  });

  console.log("Seed complete:");
  console.log(`  Categories: ${await db.category.count()}`);
  console.log(`  Cities: ${await db.city.count()} | Localities: ${await db.locality.count()}`);
  console.log(`  Agencies: ${await db.agency.count()} | Offers: ${await db.offer.count()}`);
  console.log(`  Users: ${await db.user.count()} | Bookings: ${await db.booking.count()} | Reviews: ${await db.review.count()}`);
  console.log("\nDemo logins:");
  console.log("  Admin:    admin@medisave.example / Admin@123");
  console.log("  Customer (featured): aaranya@medisave.example / Customer#123");
  console.log("  Customer: priya.sharma@example.com / Customer@123");
  console.log("  Partner:  partner2@lifeline.example.com / Partner@123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
