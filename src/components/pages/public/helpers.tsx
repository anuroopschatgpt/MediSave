"use client";

import { useEffect } from "react";

// ─── Small helpers shared by the public pages ────────────────────────────────

/** Set the browser tab title per page (SPA — no per-route documents). */
export function useDocTitle(title?: string) {
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
}

/** Set/patch the meta description (used by SEO city landings). */
export function useMetaDescription(content?: string) {
  useEffect(() => {
    if (!content) return;
    let el = document.querySelector('meta[name="description"]');
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute("name", "description");
      document.head.appendChild(el);
    }
    el.setAttribute("content", content);
  }, [content]);
}

/** JSON-LD structured data block (rendered inline; safe static content). */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] | null }) {
  if (!data) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

// ── Agency opening hours ──────────────────────────────────────────────────────

export interface DayHours {
  open?: string;
  close?: string;
  closed?: boolean;
}
export type HoursMap = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", DayHours>>;

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

function parseHours(hours: unknown): HoursMap | null {
  if (!hours || typeof hours !== "object") return null;
  return hours as HoursMap;
}

/** "09:00" → "9:00 AM" */
export function formatTime12h(t?: string): string {
  if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return "";
  const [hStr, mStr] = t.split(":");
  let h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${mStr} ${suffix}`;
}

/** Whether the agency is open right now (undefined when hours are unknown). */
export function isOpenNow(hours: unknown): boolean | undefined {
  const h = parseHours(hours);
  if (!h) return undefined;
  const today = h[DAY_KEYS[new Date().getDay()]];
  if (!today || today.closed || !today.open || !today.close) return false;
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const [oh, om = 0] = today.open.split(":").map(Number);
  const [ch, cm = 0] = today.close.split(":").map(Number);
  if ([oh, om, ch, cm].some((n) => Number.isNaN(n))) return undefined;
  return mins >= oh * 60 + om && mins <= ch * 60 + cm;
}

/** "Open today 9:00 AM – 6:00 PM" style label for the current weekday. */
export function todayHoursLabel(hours: unknown): string | null {
  const h = parseHours(hours);
  if (!h) return null;
  const today = h[DAY_KEYS[new Date().getDay()]];
  if (!today) return null;
  if (today.closed) return "Closed today";
  if (!today.open || !today.close) return null;
  return `Today ${formatTime12h(today.open)} – ${formatTime12h(today.close)}`;
}

/** All-week short summary, e.g. "Mon–Fri 9 AM – 6 PM · Sat 9 AM – 5 PM · Sun closed" (best-effort). */
export function hoursSummary(hours: unknown): string | null {
  const h = parseHours(hours);
  if (!h) return null;
  const fmt = (d: DayHours | undefined) => {
    if (!d || d.closed || !d.open || !d.close) return "Closed";
    return `${formatTime12h(d.open)} – ${formatTime12h(d.close)}`;
  };
  return ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
    .map((k) => `${k[0].toUpperCase()}${k.slice(1)} ${fmt(h[k as keyof HoursMap])}`)
    .join(" · ");
}

// ── Share / misc ──────────────────────────────────────────────────────────────

/** navigator.share with clipboard fallback. Returns true when handled. */
export async function shareOrCopy(title: string, url: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ title, url });
      return "shared";
    }
  } catch {
    /* user cancelled or unsupported → fall through to clipboard */
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

/** digits-only phone for tel:/wa.me links */
export function telDigits(phone?: string | null): string {
  return (phone ?? "").replace(/[^\d+]/g, "").replace(/^\+/, "");
}
