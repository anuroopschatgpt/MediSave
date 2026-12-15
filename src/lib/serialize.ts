// Server-side JSON field parsers & public shapes used by API routes

export function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function parseJsonObject<T = Record<string, unknown>>(value: string | null | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

type AgencyLike = {
  id: string;
  slug: string;
  name: string;
  about: string | null;
  logoText: string | null;
  logoUrl?: string | null;
  coverTheme: string;
  verified: boolean;
  status: string;
  ratingAvg: number;
  ratingCount: number;
  viewCount: number;
  payAtAgency: boolean;
  billDiscountPct?: number | null;
  addressLine1: string;
  landmark: string | null;
  pincode: string | null;
  phone: string | null;
  hoursJson: string | null;
} & {
  category?: { name: string; slug: string; icon: string } | null;
  city?: { name: string; slug: string } | null;
  locality?: { name: string; slug: string } | null;
};

export function publicAgency(a: AgencyLike & { offers?: any[] }) {
  return {
    id: a.id,
    slug: a.slug,
    name: a.name,
    about: a.about,
    logoText: a.logoText,
    logoUrl: a.logoUrl ?? null,
    coverTheme: a.coverTheme,
    verified: a.verified,
    ratingAvg: Math.round(a.ratingAvg * 10) / 10,
    ratingCount: a.ratingCount,
    viewCount: a.viewCount,
    payAtAgency: a.payAtAgency,
    billDiscountPct: a.billDiscountPct ?? null,
    addressLine1: a.addressLine1,
    landmark: a.landmark,
    pincode: a.pincode,
    phone: a.phone,
    category: a.category ? { name: a.category.name, slug: a.category.slug, icon: a.category.icon } : null,
    city: a.city ? { name: a.city.name, slug: a.city.slug } : null,
    locality: a.locality ? { name: a.locality.name, slug: a.locality.slug } : null,
    hours: parseJsonObject(a.hoursJson),
  };
}

type OfferLike = {
  id: string;
  title: string;
  description: string | null;
  originalPrice: number;
  discountedPrice: number;
  discountPct: number;
  payRoute: string;
  dailyCap: number | null;
  combinable: boolean;
  expiresAt: Date;
  status: string;
} & { agency?: any };

export function publicOffer(o: OfferLike, withAgency = false) {
  const base = {
    id: o.id,
    title: o.title,
    description: o.description,
    originalPrice: o.originalPrice,
    discountedPrice: o.discountedPrice,
    discountPct: o.discountPct,
    payRoute: o.payRoute,
    dailyCap: o.dailyCap,
    combinable: o.combinable,
    expiresAt: o.expiresAt,
    status: o.status,
    isLimitedTime: o.expiresAt ? new Date(o.expiresAt).getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000 : false,
  };
  if (withAgency && o.agency) {
    return { ...base, agency: publicAgency(o.agency) };
  }
  return base;
}
