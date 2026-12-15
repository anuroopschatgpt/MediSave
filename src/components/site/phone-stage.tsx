"use client";

import * as React from "react";
import { BRAND } from "@/config/brand";
import { BrandLogo } from "@/components/brand";
import { ShieldCheck, IndianRupee, HeartHandshake, Users, ArrowRight } from "lucide-react";

/**
 * Desktop presentation for the customer app.
 *
 * The product design (upload/Medisave.png storyboard) is a phone app. On
 * phone-sized viewports the app renders natively full-bleed. On large
 * screens (>= 900px) customer routes are presented inside a device frame
 * whose inner viewport is a true 390px-wide document — so every mobile
 * layout, sticky tab bar and safe-area behaviour renders exactly as on a
 * real phone, pixel-faithful to the storyboard.
 *
 * Admin/partner portals bypass the stage (rendered by the caller).
 */

const LARGE_QUERY = "(min-width: 900px)";

function subscribeLarge(cb: () => void) {
  const mql = window.matchMedia(LARGE_QUERY);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

function subscribeNothing() {
  return () => undefined;
}

export function PhoneStage({ children }: { children: React.ReactNode }) {
  const isLarge = React.useSyncExternalStore(
    subscribeLarge,
    () => window.matchMedia(LARGE_QUERY).matches,
    () => false,
  );
  const inIframe = React.useSyncExternalStore(
    subscribeNothing,
    () => window.self !== window.top,
    () => false,
  );

  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const [srcDoc, setSrcDoc] = React.useState<string | null>(null);

  // Initial inner location = current deep link (hash included).
  React.useEffect(() => {
    if (isLarge && !inIframe) {
      setSrcDoc(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    }
  }, [isLarge, inIframe]);

  // Keep the parent URL in sync with navigation inside the phone (same-origin).
  React.useEffect(() => {
    if (!isLarge || inIframe) return;
    const t = window.setInterval(() => {
      try {
        const inner = iframeRef.current?.contentWindow;
        if (!inner) return;
        const next = `${inner.location.pathname}${inner.location.search}${inner.location.hash}`;
        const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        if (next !== current) window.history.replaceState(null, "", next);
      } catch {
        /* cross-origin not possible here; ignore */
      }
    }, 600);
    return () => window.clearInterval(t);
  }, [isLarge, inIframe]);

  if (!isLarge || inIframe) return <>{children}</>;

  return (
    <div className="app-stage min-h-dvh w-full">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col items-center justify-center gap-10 px-6 py-8 xl:flex-row xl:gap-14">
        {/* Storyboard closing card (family-walk) — replaces the old aside */}
        <aside className="hidden w-[340px] shrink-0 flex-col gap-5 2xl:flex" aria-hidden="true">
          <div className="relative h-[560px] overflow-hidden rounded-3xl shadow-[0_32px_64px_-24px_rgba(6,44,28,0.5)]">
            <img src="/images/family-walk.png" alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-[#062a1c]/72 via-[#062a1c]/35 to-[#062a1c]/88" />
            <div className="absolute inset-0 flex flex-col justify-between p-6">
              <p className="max-w-[11rem] font-serif text-[1.55rem] italic leading-snug text-white">
                Healthy People
                <br />
                Brighter Tomorrows
              </p>
              <div className="flex flex-col gap-2.5">
                {[
                  { icon: HeartHandshake, label: "Accessible Care" },
                  { icon: IndianRupee, label: "Affordable Healthcare" },
                  { icon: ShieldCheck, label: "Trusted Providers" },
                  { icon: Users, label: "Healthier Communities" },
                ].map((f) => (
                  <span
                    key={f.label}
                    className="flex items-center gap-2.5 rounded-full bg-white/14 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur-sm"
                  >
                    <f.icon className="h-4.5 w-4.5" />
                    {f.label}
                  </span>
                ))}
                <button
                  type="button"
                  tabIndex={-1}
                  className="pressable mt-1.5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#0a3f2b] shadow-lg"
                >
                  Join {BRAND.name} <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Device frame + caption */}
        <div className="flex flex-col items-center gap-4">
          <div className="phone-bezel relative shrink-0" role="region" aria-label={`${BRAND.name} app preview`}>
            <div className="phone-screen bg-background">
              {srcDoc === null ? (
                <div className="grid h-full w-full place-items-center bg-background">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Loading preview" />
                </div>
              ) : (
                <iframe
                  ref={iframeRef}
                  src={srcDoc}
                  title={`${BRAND.name} app`}
                  className="h-full w-full border-0 bg-background"
                />
              )}
            </div>
          </div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground">
            Discover · Book · Save · Live Better
          </p>
        </div>
      </div>
    </div>
  );
}
