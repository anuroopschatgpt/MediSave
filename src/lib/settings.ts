import { db } from "@/lib/db";

export interface PlatformSettings {
  currency: string;
  country: string;
  taxLabel: string; // e.g. GST
  taxPct: number; // tax applied on platform fee (not on medical service price)
  commissionPct: number; // platform commission on agency settlement (online bookings)
  platformFeePaise: number; // flat convenience fee added to online checkout (0 = disabled)
  bookingFeePaise: number; // optional fee for pay-at-agency reservations (0 = disabled)
  payoutScheduleDays: number; // settlement release window after redemption
  cancellationWindowHours: number; // free cancellation window before visit / expiry
  supportEmail: string;
  supportPhone: string;
  gatewayMode: "SANDBOX" | "LIVE"; // LIVE requires real gateway keys configured in FlexiFunnels / provider
  gatewayProvider: string; // RAZORPAY | FLEXIPAY | ...
  requireOfferModeration: boolean; // new agency offers need admin approval
  abandonedCheckoutEnabled: boolean;
}

export const DEFAULT_SETTINGS: PlatformSettings = {
  currency: "INR",
  country: "IN",
  taxLabel: "GST",
  taxPct: 0,
  commissionPct: 8,
  platformFeePaise: 0,
  bookingFeePaise: 0,
  payoutScheduleDays: 7,
  cancellationWindowHours: 24,
  supportEmail: "support@medisave.example",
  supportPhone: "+91 80000 00000",
  gatewayMode: "SANDBOX",
  gatewayProvider: "SANDBOX",
  requireOfferModeration: true,
  abandonedCheckoutEnabled: true,
};

const SETTINGS_KEY = "platform";

export async function getSettings(): Promise<PlatformSettings> {
  const row = await db.settings.findUnique({ where: { key: SETTINGS_KEY } });
  if (!row) return { ...DEFAULT_SETTINGS };
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.valueJson) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(patch: Partial<PlatformSettings>): Promise<PlatformSettings> {
  const current = await getSettings();
  const next = { ...current, ...patch };
  await db.settings.upsert({
    where: { key: SETTINGS_KEY },
    update: { valueJson: JSON.stringify(next), updatedAt: new Date() },
    create: { key: SETTINGS_KEY, valueJson: JSON.stringify(next) },
  });
  return next;
}
