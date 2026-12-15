// ─── Imagery map: category/slug/keyword → generated brand imagery (visual only) ──
// Zero schema/API impact — purely presentational mapping used by cards & pages.

export type CategoryImageKey =
  | "doctors" | "clinics" | "diagnostics" | "dental" | "eye-care" | "hospitals"
  | "pharmacy" | "physiotherapy" | "home-care" | "wellness";

/** Cover image per agency category (generated premium interiors / promos). */
export const CATEGORY_COVER: Record<string, string> = {
  doctors: "/images/doc-aanya.png",
  clinics: "/images/clinic-apollo.png",
  diagnostics: "/images/agency-lifeline.png",
  dental: "/images/agency-sunrise.png",
  "eye-care": "/images/agency-clearsight.png",
  hospitals: "/images/agency-harmony.png",
  pharmacy: "/images/prod-medicine.png",
  physiotherapy: "/images/agency-wellmove.png",
  "home-care": "/images/agency-serenecare.png",
  wellness: "/images/prod-vitamind.png",
};

/** Full-bleed hero per agency slug (storyboard S10 — doctors get portraits).
 *  Every partner has a UNIQUE cover — no two agencies share an image. */
export const AGENCY_HERO: Record<string, string> = {
  "apollo-clinic": "/images/clinic-apollo.png",
  "dr-aanya-rao": "/images/doc-aanya.png",
  "dr-ks-mehta": "/images/doc-mehta.png",
  "healthplus-diagnostics": "/images/agency-healthplus.png",
  "lifeline-diagnostics": "/images/agency-lifeline.png",
  "sunrise-dental-studio": "/images/agency-sunrise.png",
  "clearsight-eye-care": "/images/agency-clearsight.png",
  "wellmove-physiotherapy": "/images/agency-wellmove.png",
  "mediplus-chemist": "/images/agency-mediplus.png",
  "serenecare-home-nursing": "/images/agency-serenecare.png",
  "harmony-multispeciality-hospital": "/images/agency-harmony.png",
  "radiant-skin-family-clinic": "/images/agency-radiant.png",
  "primescan-advanced-imaging": "/images/agency-primescan.png",
};

export function agencyHeroFor(slug: string, icon?: string | null): string {
  return AGENCY_HERO[slug] ?? coverFor(icon);
}

/** Product-style thumb per offer-category (diagnostics/pharmacy listing rows). */
export const CATEGORY_PRODUCT: Record<string, string> = {
  doctors: "/images/doc-aanya.png",
  clinics: "/images/clinic-apollo.png",
  diagnostics: "/images/prod-checkup.png",
  dental: "/images/offer-dental.png",
  "eye-care": "/images/offer-eye.png",
  hospitals: "/images/offer-package.png",
  pharmacy: "/images/prod-multivitamin.png",
  physiotherapy: "/images/offer-diagnostic.png",
  "home-care": "/images/offer-diagnostic.png",
  wellness: "/images/prod-vitamind.png",
};

/** Offer imagery by title keyword (S13/S14 product rows — HbA1c, Thyroid, strips…). */
const OFFER_KEYWORD_IMAGE: Array<[RegExp, string]> = [
  // Doctor-consultation deals show the doctor, not a product tile —
  // "Endocrinologist Consultation" must show the male senior endocrinologist.
  [/endocrinolog/i, "/images/doc-mehta.png"],
  [/hba1c|hb a1c|blood sugar|diabetes/i, "/images/prod-hba1c.png"],
  [/thyroid/i, "/images/prod-thyroid.png"],
  [/strip|accu-?chek|glucometer/i, "/images/prod-strips.png"],
  [/multivitamin|multi ?vitamin/i, "/images/prod-multivitamin.png"],
  [/vitamin|supplement|capsule|tablet/i, "/images/prod-vitamind.png"],
  [/checkup|package|screening|panel/i, "/images/prod-checkup.png"],
  [/dental|scaling|whitening|teeth/i, "/images/offer-dental.png"],
  [/eye|vision|refraction/i, "/images/offer-eye.png"],
  [/medicine|pharmacy|drug/i, "/images/prod-medicine.png"],
  // X-ray films BEFORE the generic scan rule — "CT Scan — Chest" must still
  // fall through to /mri|ct / → offer-diagnostic (order matters).
  // Accepts "x-ray", "x ray", "xray" and unicode-hyphen variants ("X‑Ray")
  // so titles like "Digital X-Ray" always map to the radiograph thumb.
  [/x[\s\u2010-\u2015-]?ray|chest\s*pa|radiograph/i, "/images/prod-xray.png"],
  [/mri|ct |ultrasound|scan|imaging/i, "/images/offer-diagnostic.png"],
];

export function offerImageFor(title: string, icon?: string | null): string {
  for (const [re, img] of OFFER_KEYWORD_IMAGE) {
    if (re.test(title)) return img;
  }
  return productFor(icon);
}

/** Deterministic pseudo-distance (km) for a locality — demo data, visual only. */
export function localityDistance(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return Math.round((1.2 + (h % 110) / 10) * 10) / 10; // 1.2 – 12.1 km
}

/** Deterministic pseudo map-pin position (percent) for a locality — visual only. */
export function localityPin(name: string): { x: number; y: number } {
  let h = 7;
  for (let i = 0; i < name.length; i++) h = (h * 33 + name.charCodeAt(i)) >>> 0;
  return { x: 10 + (h % 78), y: 12 + ((h >> 4) % 72) };
}

/** Category slug is not always available in card data — icon-keyed variants. */
export const ICON_COVER: Record<string, string> = {
  stethoscope: "/images/doc-aanya.png",
  userRound: "/images/clinic-apollo.png",
  microscope: "/images/offer-diagnostic.png",
  hospital: "/images/offer-package.png",
  smile: "/images/offer-dental.png",
  eye: "/images/offer-eye.png",
  pill: "/images/prod-medicine.png",
  activity: "/images/clinic-apollo.png",
  home: "/images/welcome-family.png",
  heartPulse: "/images/prod-vitamind.png",
};

export const ICON_PRODUCT: Record<string, string> = {
  stethoscope: "/images/doc-aanya.png",
  userRound: "/images/clinic-apollo.png",
  microscope: "/images/prod-checkup.png",
  hospital: "/images/offer-package.png",
  smile: "/images/offer-dental.png",
  eye: "/images/offer-eye.png",
  pill: "/images/prod-medicine.png",
  activity: "/images/offer-diagnostic.png",
  home: "/images/offer-diagnostic.png",
  heartPulse: "/images/prod-vitamind.png",
};

export function coverFor(icon?: string | null): string {
  return (icon && ICON_COVER[icon]) || "/images/clinic-apollo.png";
}
export function productFor(icon?: string | null): string {
  return (icon && ICON_PRODUCT[icon]) || "/images/prod-checkup.png";
}

/** Doctor-style portrait pool for avatar placeholders (fictional reviewers/team). */
/** Member avatar photo for known demo personas; undefined → initials disc. */
export function avatarFor(name?: string | null): string | undefined {
  if (!name) return undefined;
  const n = name.toLowerCase();
  if (n.startsWith("aaranya")) return "/images/avatar-aaranya.png";
  if (n.startsWith("rahul")) return "/images/avatar-rahul.png";
  return undefined;
}

/** Pastel disc palette for family initials avatars (storyboard S20). */
export const AVATAR_TONES = [
  "bg-orange-100 text-orange-700",
  "bg-violet-100 text-violet-700",
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-rose-100 text-rose-700",
];

export function avatarToneFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

export function initialsFor(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
}

/** Person-avatar pool for unknown-name portraits (Indian, gender-mixed set of
 *  the 5 generated avatars — NOT doctor portraits, so casual names never get
 *  a clinical coat photo). */
export const PORTRAITS = [
  "/images/avatar-aaranya.png", "/images/avatar-rahul.png", "/images/avatar-female2.png",
  "/images/avatar-male2.png", "/images/avatar-female3.png",
];

/** Explicit name → portrait mapping for known demo personas (case-insensitive
 *  prefix match) — Indian portraits, female names get female photos. Unknown
 *  names fall back to the deterministic hash pool above. */
const PORTRAIT_NAME_MAP: Array<[string, string]> = [
  ["ananya s.", "/images/avatar-female2.png"],
  ["farhan k.", "/images/avatar-male2.png"],
  ["dr. kavita r.", "/images/avatar-female3.png"],
  ["priya", "/images/avatar-priya.png"],
  ["aisha", "/images/avatar-female2.png"],
  ["meera", "/images/avatar-aaranya.png"],
  ["aaranya", "/images/avatar-aaranya.png"],
  ["vikram", "/images/avatar-male2.png"],
  ["arjun", "/images/avatar-rahul.png"],
  ["rahul", "/images/avatar-rahul.png"],
];

export function portraitFor(seed: string): string {
  const n = seed.trim().toLowerCase();
  for (const [prefix, img] of PORTRAIT_NAME_MAP) {
    if (n.startsWith(prefix)) return img;
  }
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 17 + seed.charCodeAt(i)) >>> 0;
  return PORTRAITS[h % PORTRAITS.length];
}
