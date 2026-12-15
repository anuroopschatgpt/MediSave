"use client";

import * as React from "react";
import { AppProvider, useApp } from "@/lib/client/store";
import { useHashRoute, navigate } from "@/lib/client/router";
import { SiteNav, MobileTabBar } from "@/components/site/nav";
import { SiteFooter } from "@/components/site/footer";
import { SplashOverlay, SPLASH_CONTINUE_EVENT } from "@/components/site/splash";
import { PhoneStage } from "@/components/site/phone-stage";
import { CardSkeleton } from "@/components/shared/bits";

import HomePage from "@/components/pages/public/HomePage";
import SearchPage from "@/components/pages/public/SearchPage";
import AgencyDetailPage from "@/components/pages/public/AgencyDetailPage";
import CityLandingPage from "@/components/pages/public/CityLandingPage";
import LegalPage from "@/components/pages/public/LegalPage";
import WelcomePage from "@/components/pages/public/WelcomePage";
import AuthPage from "@/components/pages/auth/AuthPage";
import CheckoutPage from "@/components/pages/customer/CheckoutPage";
import BookingSuccessPage from "@/components/pages/customer/BookingSuccessPage";
import AccountPage from "@/components/pages/customer/AccountPage";
import BookingDetailPage from "@/components/pages/customer/BookingDetailPage";
import PartnerPortal from "@/components/pages/partner/PartnerPortal";
import AdminPortal from "@/components/pages/admin/AdminPortal";

// ─── Route registry: hash-routed SPA (single Next.js route: /) ────────────────

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-5xl font-bold text-primary">404</p>
      <h1 className="mt-3 text-xl font-semibold text-foreground">Page not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">The page you're looking for doesn't exist or has moved.</p>
      <button onClick={() => navigate("/")} className="mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground">
        Back to home
      </button>
    </div>
  );
}

function RequireRole({ roles, children }: { roles: Array<"CUSTOMER" | "AGENCY" | "ADMIN">; children: React.ReactNode }) {
  const { ready, user } = useApp();
  const route = useHashRoute();
  if (!ready) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-10">
        <CardSkeleton /><CardSkeleton />
      </div>
    );
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-xl font-semibold text-foreground">Please sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">You need an account to access this area.</p>
        <button
          onClick={() => navigate(`/signin?next=${encodeURIComponent(route.path)}`)}
          className="mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          Sign in
        </button>
      </div>
    );
  }
  if (!roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-xl font-semibold text-foreground">Access restricted</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This area requires a {roles.join(" or ").toLowerCase()} account. You're signed in as {user.role.toLowerCase()}.
        </p>
        <button onClick={() => navigate("/")} className="mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground">
          Back to home
        </button>
      </div>
    );
  }
  return <>{children}</>;
}

function Router() {
  const route = useHashRoute();
  const [s0, s1, s2] = route.segments;

  React.useEffect(() => {
    // Light theme only for v1 (premium calm health-tech look)
    document.documentElement.classList.remove("dark");
  }, []);

  if (!s0) return <HomePage />;
  switch (s0) {
    case "search":
      return <SearchPage />;
    case "welcome":
      return <WelcomePage />;
    case "agency":
      return s1 ? <AgencyDetailPage slug={s1} /> : <NotFound />;
    case "city":
      return s1 ? <CityLandingPage slug={s1} /> : <NotFound />;
    case "legal":
      return s1 ? <LegalPage doc={s1} /> : <NotFound />;
    case "signin":
      return <AuthPage mode="signin" />;
    case "signup":
      return <AuthPage mode="signup" />;
    case "checkout":
      return (
        <RequireRole roles={["CUSTOMER", "AGENCY", "ADMIN"]}>
          {s1 === "bill" && s2 ? (
            <CheckoutPage offerId="walkin" walkinSlug={s2} />
          ) : s1 ? (
            <CheckoutPage offerId={s1} />
          ) : (
            <NotFound />
          )}
        </RequireRole>
      );
    case "booking-success":
      return (
        <RequireRole roles={["CUSTOMER", "AGENCY", "ADMIN"]}>
          {s1 ? <BookingSuccessPage reference={s1} /> : <NotFound />}
        </RequireRole>
      );
    case "booking":
      return (
        <RequireRole roles={["CUSTOMER", "AGENCY", "ADMIN"]}>
          {s1 ? <BookingDetailPage reference={s1} /> : <NotFound />}
        </RequireRole>
      );
    case "account":
      return (
        <RequireRole roles={["CUSTOMER"]}>
          <AccountPage section={s1 ?? "bookings"} />
        </RequireRole>
      );
    case "partner":
      return (
        <RequireRole roles={["AGENCY"]}>
          <PartnerPortal section={s1 ?? "overview"} />
        </RequireRole>
      );
    case "admin":
      return (
        <RequireRole roles={["ADMIN"]}>
          <AdminPortal section={s1 ?? "overview"} />
        </RequireRole>
      );
    default:
      return <NotFound />;
  }
}

/**
 * Chrome plan per route family (storyboard presentation):
 * - Customer app screens (home/search/agency/checkout/booking/account/auth/welcome)
 *   render full-bleed white app screens with the bottom tab bar — no site nav or
 *   marketing footer. Pages own their headers (app header, back buttons…).
 * - Legal docs & city landings keep the site nav + footer (SEO + a11y chrome).
 * - Admin/partner portals keep the site nav + footer (desktop tools).
 */
const APP_EXACT = new Set(["/", "", "/welcome", "/signin", "/signup"]);
function isCustomerAppRoute(path: string): boolean {
  if (APP_EXACT.has(path)) return true;
  return (
    path.startsWith("/search") ||
    path.startsWith("/agency") ||
    path.startsWith("/checkout") ||
    path.startsWith("/booking") ||
    path.startsWith("/account")
  );
}

/** First-run gate: once the cover is dismissed via its arrow, signed-out
 *  first-time visitors are handed over to the welcome screen. */
function WelcomeGate() {
  const { ready, user } = useApp();
  const route = useHashRoute();
  React.useEffect(() => {
    if (!ready || user) return;
    if (route.path !== "/" && route.path !== "") return;
    let seen = true;
    try {
      seen = window.localStorage.getItem("ms.welcome.seen") === "1";
    } catch {
      seen = true;
    }
    if (seen) return;
    // The splash is modal now — advance only on its arrow tap
    // (SPLASH_CONTINUE_EVENT), never on a timer.
    const onContinue = () => navigate("/welcome", { replace: true });
    window.addEventListener(SPLASH_CONTINUE_EVENT, onContinue, { once: true });
    return () => window.removeEventListener(SPLASH_CONTINUE_EVENT, onContinue);
  }, [ready, user, route.path]);
  return null;
}

function AppShell() {
  const route = useHashRoute();
  const isPortal = route.segments[0] === "admin" || route.segments[0] === "partner";
  const isAppRoute = !isPortal && isCustomerAppRoute(route.path);
  // Full-bleed screens (welcome / auth) hide the tab bar too.
  const isBareScreen = route.path === "/welcome" || route.path === "/signin" || route.path === "/signup";

  // If a portal route is opened inside the desktop phone preview, break out to
  // the native full-width document (portals are desktop tools, not in-phone).
  // A reload guarantees the parent boots with the freshest session cookie
  // (e.g. right after signing in inside the phone) before the role gate runs.
  React.useEffect(() => {
    try {
      if (isPortal && window.self !== window.top) {
        const parent = window.parent as Window;
        if (parent.location.hash !== route.hash) parent.location.hash = route.hash;
        parent.location.reload();
      }
    } catch {
      /* same-origin only; ignore */
    }
  }, [isPortal, route.hash]);

  const shell = (
    <div className="flex min-h-screen flex-col bg-background">
      {isAppRoute ? null : <SiteNav />}
      <main id="main-content" role="main" className={isAppRoute ? "flex-1" : "flex-1 pb-20 md:pb-0"}>
        <Router />
      </main>
      {isAppRoute ? null : <SiteFooter />}
      {!isPortal && !isBareScreen && <MobileTabBar />}
    </div>
  );

  if (isPortal) return shell;
  return (
    <PhoneStage>
      <SplashOverlay />
      <WelcomeGate />
      {shell}
    </PhoneStage>
  );
}

export default function Page() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
