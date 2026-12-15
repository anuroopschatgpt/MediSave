"use client";

import { AlertTriangle, HeartHandshake, ShieldCheck, IndianRupee, Users, ArrowRight } from "lucide-react";
import { BRAND } from "@/config/brand";
import { BrandLogo } from "@/components/brand";
import { useApp } from "@/lib/client/store";
import { navigate, useHashRoute } from "@/lib/client/router";

// ─── Footer with brand banner, trust pillars & mandatory medical disclaimer ──

const PILLARS = [
  { icon: HeartHandshake, title: "Accessible Care", body: `Verified partners across ${BRAND.serviceCity}, bookable in minutes.` },
  { icon: IndianRupee, title: "Affordable Healthcare", body: "Real, capped discounts — up to 50% off standard prices." },
  { icon: ShieldCheck, title: "Trusted Providers", body: "Every agency is identity and licence verified before listing." },
  { icon: Users, title: "Healthier Communities", body: "Preventive checkups made affordable for every family." },
];

export function SiteFooter() {
  const { boot } = useApp();
  const route = useHashRoute();
  const isPortal = route.segments[0] === "admin" || route.segments[0] === "partner";
  const support = boot?.publicSettings.supportEmail ?? BRAND.supportEmail;

  return (
    <footer className="mt-auto border-t border-border/70 bg-white">
      {/* Visible medical disclaimer strip (product rule) */}
      <div className="border-b border-amber-100 bg-amber-50/80">
        <p className="mx-auto flex max-w-6xl items-start gap-2 px-4 py-3 text-xs leading-relaxed text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <strong>{BRAND.name} does not provide medical advice or emergency services.</strong> For emergencies, contact your local
            emergency service immediately. Discounts listed are provided by independent, verified agencies; {BRAND.name} is a
            discovery &amp; booking platform and is not a healthcare provider.
          </span>
        </p>
      </div>

      {/* Brand banner — “Healthy People, Brighter Tomorrows” (storyboard closing panel).
          Hidden on admin/partner portal pages (desktop tools, no acquisition CTA). */}
      {!isPortal && (
        <div className="mx-auto max-w-6xl px-4 pt-10">
          <div className="brand-gradient-sheen relative overflow-hidden rounded-3xl">
            <img
              src="/images/footer-family.png"
              alt="A family walking together in a sunlit park"
              className="absolute inset-0 h-full w-full object-cover object-top opacity-45"
              loading="lazy"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#06301f]/90 via-[#06301f]/55 to-transparent" />
            <div className="relative flex min-h-[220px] flex-col gap-6 p-6 sm:p-10 md:flex-row md:items-center md:justify-between">
              <div className="max-w-md">
                <h2 className="text-2xl font-bold leading-tight text-white sm:text-3xl">
                  Healthy People,<br />Brighter Tomorrows
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-emerald-50/90">
                  Join thousands of {BRAND.serviceCity} families saving on verified healthcare — consultations, checkups, dental, eye care and more.
                </p>
              </div>
              <button
                onClick={() => navigate("/signup?role=customer")}
                className="pressable inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-white px-6 py-3 text-sm font-semibold text-emerald-800 shadow-lg transition hover:bg-emerald-50 md:self-auto"
              >
                Join {BRAND.name} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Trust pillars */}
      <div className="mx-auto grid max-w-6xl gap-3 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
        {PILLARS.map((p) => (
          <div key={p.title} className="card-soft flex items-start gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent">
              <p.icon className="h-5 w-5 text-primary" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">{p.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{p.body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <BrandLogo size="md" />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">{BRAND.description}</p>
        </div>
        <nav aria-label="Company">
          <p className="mb-3 text-sm font-semibold text-foreground">Company</p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/legal/about">About</a></li>
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/legal/contact">Contact</a></li>
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/legal/help">Help Centre</a></li>
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/signup?role=agency">Partner With Us</a></li>
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/legal/disclaimer">Medical Disclaimer</a></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <p className="mb-3 text-sm font-semibold text-foreground">Legal</p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/legal/terms">Terms of Use</a></li>
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/legal/privacy">Privacy Policy</a></li>
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/legal/refund">Refund &amp; Cancellation Policy</a></li>
            <li><a className="inline-block py-1.5 hover:text-primary" href="#/legal/partner-terms">Agency Partner Terms</a></li>
          </ul>
        </nav>
        <div>
          <p className="mb-3 text-sm font-semibold text-foreground">Support</p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li className="py-1.5">Email: <a className="text-primary hover:underline" href={`mailto:${support}`}>{support}</a></li>
            {(boot?.publicSettings.supportPhone || BRAND.supportPhone) && (
              <li className="py-1.5">Phone: <a className="text-primary hover:underline" href={`tel:${(boot?.publicSettings.supportPhone ?? BRAND.supportPhone).replace(/\s/g, "")}`}>{boot?.publicSettings.supportPhone ?? BRAND.supportPhone}</a></li>
            )}
            <li className="py-1.5">Mon–Sat, 9:00–18:00 IST</li>
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            {BRAND.legalEntity} · {BRAND.registeredAddress}
          </p>
        </div>
      </div>
      <div className="border-t border-border/60 py-4">
        <p className="mx-auto max-w-6xl px-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {BRAND.name} · Demo build with fictional agencies, prices and reviews · {BRAND.jurisdiction}
        </p>
      </div>
    </footer>
  );
}
