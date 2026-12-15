"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { BRAND } from "@/config/brand";
import { navigate } from "@/lib/client/router";
import { useApp } from "@/lib/client/store";
import { useDocTitle } from "./helpers";

// ─── Welcome (storyboard S2) — first-run screen shown once per browser ───────
// Rendered after the splash for signed-out visitors; "Next" → /signup and sets
// the localStorage gate. Signed-in users never see it (gate + route wiring).

const KEY = "ms.welcome.seen";

export default function WelcomePage() {
  const { user, ready } = useApp();
  useDocTitle(`Welcome to ${BRAND.name}`);

  // Signed-in users skip onboarding entirely.
  React.useEffect(() => {
    if (ready && user) navigate("/", { replace: true });
  }, [ready, user]);

  const onNext = () => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      /* private mode — gate is best-effort */
    }
    navigate("/signup?role=customer");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-white px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))]">
      {/* Headline — three lines, ink */}
      <header className="pt-4">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.45 }}
          className="text-[2rem] font-bold leading-[1.12] tracking-tight text-ink sm:text-4xl"
        >
          Quality
          <br />
          Healthcare.
          <br />
          Lower Costs.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="mt-3 text-sm font-medium text-muted-foreground sm:text-base"
        >
          Discover, Book, Save. Live Better.
        </motion.p>
      </header>

      {/* Family photo card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", bounce: 0, duration: 0.5, delay: 0.1 }}
        className="relative mt-6 flex-1"
      >
        <img
          src="/images/welcome-family.png"
          alt="A smiling family of four in soft studio light"
          className="h-full max-h-[420px] min-h-[240px] w-full rounded-3xl object-cover shadow-[0_24px_48px_-24px_rgba(6,44,28,0.4)]"
        />
        <p className="mt-3 text-center text-xs text-muted-foreground sm:hidden">
          Trusted clinics, labs and pharmacies in {BRAND.serviceCity}
        </p>
      </motion.div>

      {/* Dots (3, first green) + ink Next pill */}
      <div className="mt-6">
        <div className="mb-5 flex justify-center gap-1.5" aria-hidden>
          <span className="h-1.5 w-6 rounded-full bg-primary" />
          <span className="h-1.5 w-1.5 rounded-full bg-border" />
          <span className="h-1.5 w-1.5 rounded-full bg-border" />
        </div>
        <button
          onClick={onNext}
          className="pressable h-[52px] w-full rounded-full bg-ink text-base font-semibold text-white transition hover:bg-[#0e231b] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Next
        </button>
        <button
          onClick={() => {
            try {
              window.localStorage.setItem(KEY, "1");
            } catch {}
            navigate("/signin");
          }}
          className="mx-auto mt-4 block min-h-11 px-4 text-sm font-medium text-muted-foreground transition hover:text-primary"
        >
          Already have an account? Sign In
        </button>
      </div>
    </div>
  );
}
