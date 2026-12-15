"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";

/**
 * Global motion configuration (previous report Finding 6; Apple design skill §14).
 * `reducedMotion="user"` makes every framer-motion transform animation degrade to
 * a short cross-fade when the OS "reduce motion" setting is on — matching the
 * CSS media queries in globals.css. Opacity animations are preserved so state
 * changes stay visible without vestibular risk.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
