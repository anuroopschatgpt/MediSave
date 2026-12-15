"use client";

import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

// ─── Brand logo: premium emerald heart-cross mark + SF-style wordmark ────────
// Vector mark stays crisp at every size; swap via BRAND.logoAssetUrl to rebrand.
// Premium details: dual-tone gradient, inner glass highlight, soft squircle.

function HeartCrossMark({ className, box }: { className?: string; box: string }) {
  return (
    <span
      aria-hidden
      className={cn(box, "relative grid place-items-center rounded-[28%] shadow-[0_8px_20px_-8px_rgba(0,105,63,0.55)]", className)}
    >
      <svg viewBox="0 0 48 48" fill="none" className="h-full w-full">
        <defs>
          <linearGradient id="ms-heart" x1="8" y1="5" x2="40" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#35C97F" />
            <stop offset="0.5" stopColor="#00A862" />
            <stop offset="1" stopColor="#00693F" />
          </linearGradient>
          <linearGradient id="ms-sheen" x1="24" y1="4" x2="24" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M24 42.6C20.5 40 5.4 29.2 5.4 18.4 5.4 11.6 10.8 6.4 17.2 6.4c3 0 5.3 1.4 6.8 3.5 1.5-2.1 3.8-3.5 6.8-3.5 6.4 0 11.8 5.2 11.8 12 0 10.8-15.1 21.6-18.6 24.2Z"
          fill="url(#ms-heart)"
        />
        {/* glass highlight — crystal sheen across the upper lobe */}
        <path
          d="M17.4 8.6c-4.9.8-8.6 5-8.6 10 0 1.6.4 3.2 1 4.7 1.9-6.3 6.6-11 12.6-13.4-1.4-1-3.2-1.6-5-1.3Z"
          fill="url(#ms-sheen)"
        />
        {/* cross — optical center, softer joins */}
        <path
          d="M21.3 15.2h5.4a1 1 0 0 1 1 1v4.1h4.1a1 1 0 0 1 1 1v5.4a1 1 0 0 1-1 1h-4.1v4.1a1 1 0 0 1-1 1h-5.4a1 1 0 0 1-1-1v-4.1h-4.1a1 1 0 0 1-1-1v-5.4a1 1 0 0 1 1-1h4.1v-4.1a1 1 0 0 1 1-1Z"
          fill="#fff"
        />
      </svg>
    </span>
  );
}

export function BrandLogo({ size = "md", withWordmark = true, className, dark }: { size?: "sm" | "md" | "lg"; withWordmark?: boolean; className?: string; dark?: boolean }) {
  const box = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-14 w-14" : "h-10 w-10";
  const text = size === "sm" ? "text-[1.05rem]" : size === "lg" ? "text-[1.8rem]" : "text-[1.35rem]";
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {BRAND.logoAssetUrl ? (
        <img src={BRAND.logoAssetUrl} alt={`${BRAND.name} logo`} className={cn(box, "rounded-[28%] object-cover")} />
      ) : (
        <HeartCrossMark box={box} />
      )}
      {withWordmark && (
        <span className="inline-flex flex-col leading-none">
          <span className={cn(text, "font-bold tracking-[-0.02em]")}>
            <span className={dark ? "text-white" : "text-foreground"}>{BRAND.name.slice(0, BRAND.wordmarkSplitIndex)}</span>
            <span className={dark ? "text-emerald-300" : "text-[#00a862]"}>{BRAND.name.slice(BRAND.wordmarkSplitIndex)}</span>
          </span>
          {size !== "sm" && (
            <span className={cn("mt-1 text-[0.62rem] font-medium tracking-[0.02em]", dark ? "text-white/70" : "text-muted-foreground")}>
              {BRAND.tagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
