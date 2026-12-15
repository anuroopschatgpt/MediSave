"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { BRAND } from "@/config/brand";

// ─── Splash (cover-medisave) — plays on EVERY app start ─────────────────────
// The app always opens with the full-bleed cover (upload/MediSave App image2.png
// — "Quality Healthcare. Lower Costs." / "Discover. Book. Save. Live Better.").
// The ONLY way forward is tapping the white arrow at the bottom-right —
// no auto-dismiss, no tap-anywhere-to-skip. Pure look-and-feel: no routing,
// no data touched.
//
// The arrow is a live button (this artwork carries no printed arrow) anchored
// to the aspect-locked cover box — min-w/min-h + aspect-ratio (the CSS
// equivalent of object-cover) — so its percentage position stays glued to the
// artwork's pixel grid on any screen shape.

const COVER_W = 928;
const COVER_H = 1695;
const ARROW_X = 0.87;  // bottom-right, right of the wave tagline
const ARROW_Y = 0.912;
export const SPLASH_CONTINUE_EVENT = "medisave:splash-continue";

export function SplashOverlay() {
  const [show, setShow] = React.useState(false);

  React.useEffect(() => {
    setShow(true);
  }, []);

  const dismiss = React.useCallback(() => {
    setShow(false);
    window.dispatchEvent(new CustomEvent(SPLASH_CONTINUE_EVENT));
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="splash"
          role="dialog"
          aria-label={`${BRAND.name} — ${BRAND.tagline}`}
          aria-modal="true"
          className="fixed inset-0 z-[100] overflow-hidden bg-[#0b2a1e]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015, transition: { duration: 0.45, ease: "easeOut" } }}
        >
          {/* Aspect-locked cover box — always covers the viewport, percentages
              inside map exactly to the artwork's own pixel grid. */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{
              aspectRatio: `${COVER_W} / ${COVER_H}`,
              minWidth: "100%",
              minHeight: "100%",
            }}
          >
            <motion.img
              src="/images/cover-medisave.png"
              alt={`${BRAND.name} — Quality Healthcare. Lower Costs. Discover. Book. Save. Live Better.`}
              className="absolute inset-0 h-full w-full select-none"
              draggable={false}
              initial={{ scale: 1.035 }}
              animate={{ scale: 1 }}
              transition={{ duration: 2.2, ease: "easeOut" }}
            />

            {/* THE continue arrow — the only interactive element on the cover. */}
            <motion.button
              type="button"
              aria-label="Continue"
              onClick={dismiss}
              className="group absolute grid place-items-center rounded-full bg-white shadow-[0_10px_30px_-6px_rgba(0,45,28,0.45)] outline-none ring-[#0f5c3f]/25 transition-shadow focus-visible:ring-4"
              style={{
                left: `${ARROW_X * 100}%`,
                top: `${ARROW_Y * 100}%`,
                width: "10%",
                aspectRatio: "1 / 1",
              }}
              initial={{ opacity: 0, scale: 0.6, x: "-50%", y: "-50%" }}
              animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: "spring", bounce: 0.45, duration: 0.7, delay: 0.35 }}
            >
              <ArrowRight
                className="text-[#009257] transition-transform duration-200 group-hover:translate-x-0.5 group-active:translate-x-0.5"
                style={{ width: "46%", height: "46%" }}
                strokeWidth={2.6}
              />
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
