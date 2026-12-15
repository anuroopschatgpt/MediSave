"use client";

import { useCallback, useSyncExternalStore } from "react";

// ─── Tiny hash router (the SPA renders every route from src/app/page.tsx) ────

export interface RouteInfo {
  path: string; // e.g. "/agency/novacare-family-clinic"
  segments: string[]; // e.g. ["agency", "novacare-family-clinic"]
  query: URLSearchParams;
  hash: string;
}

/** Hydration-safe snapshot cache — Object.is-stable between hash changes */
let snapHash: string | null = null;
let snapRoute: RouteInfo;

function clientSnapshot(): RouteInfo {
  const raw = typeof window === "undefined" ? "" : window.location.hash.replace(/^#/, "");
  if (snapHash !== raw) {
    snapHash = raw;
    const [pathPart, queryPart = ""] = raw.split("?");
    const path = pathPart || "/";
    snapRoute = {
      path,
      segments: path.split("/").filter(Boolean),
      query: new URLSearchParams(queryPart),
      hash: raw,
    };
  }
  return snapRoute;
}

/** Server render (and hydration pass) always sees the home route; React
 *  re-renders to the real hash route right after hydration — no mismatch. */
const SERVER_ROUTE: RouteInfo = {
  path: "/",
  segments: [],
  query: new URLSearchParams(),
  hash: "",
};

function serverSnapshot(): RouteInfo {
  return SERVER_ROUTE;
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useHashRoute(): RouteInfo {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}

export function navigate(to: string, opts?: { replace?: boolean }) {
  const target = to.startsWith("#") ? to : `#${to.startsWith("/") ? to : `/${to}`}`;
  if (opts?.replace) {
    window.history.replaceState(null, "", target);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = target;
  }
  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
}

export function back() {
  if (window.history.length > 1) window.history.back();
  else navigate("/");
}

/** Returns a stable navigate callback */
export function useNavigate() {
  return useCallback((to: string, opts?: { replace?: boolean }) => navigate(to, opts), []);
}
