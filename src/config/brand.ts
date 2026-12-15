// ─── MediSave Brand Configuration ────────────────────────────────────────────
// SINGLE SOURCE OF TRUTH for brand identity. Replace these values (and the logo
// in src/components/brand.tsx) to rebrand the entire platform in one place.

export const BRAND = {
  name: "MediSave",
  tagline: "Healthcare for a Brighter You",
  taglineAlt: "Better Healthcare, Brighter Tomorrows",
  description:
    "Discover genuine discounts at verified clinics, labs, hospitals, pharmacies and wellness centres. Book in minutes — pay online or at the agency.",
  supportEmail: "support@medisave.example",
  supportPhone: "+91 80000 00000",
  legalEntity: "[Legal Entity Name Pvt. Ltd.]",
  registeredAddress: "[Registered Address, City, State — PIN]",
  jurisdiction: "[India]",
  gstin: "[Tax Registration No.]",
  paymentGateway: "[Payment Gateway Name]",
  // Replace with your logo asset (e.g. "/logo.svg" in /public) — the wordmark below is a styled placeholder
  logoAssetUrl: "",
  // How many characters of BRAND.name render in the foreground colour before
  // switching to the primary accent (used only while logoAssetUrl is empty).
  wordmarkSplitIndex: 4,
  // MediSave currently operates in a single city (v1). Shown pinned across the app.
  serviceCity: "Bangalore",
};

export type Brand = typeof BRAND;
