"use client";

/* eslint-disable react-hooks/set-state-in-effect -- AppProvider intentionally flips state after mount-time session/bootstrap fetches (standard provider hydration pattern) */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client/api";

// ─── Session + bootstrap context shared by every page ────────────────────────

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: "CUSTOMER" | "AGENCY" | "ADMIN";
  status: string;
  agencyId: string | null;
  emailConsent: boolean;
  whatsappConsent: boolean;
  avatarUrl?: string | null; // uploaded profile photo (CUSTOMER)
}

export interface AgencyBrief {
  id: string;
  name: string;
  slug: string;
  status: string;
  verified: boolean;
  logoText: string | null;
  logoUrl?: string | null; // uploaded display picture
  coverTheme: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  blurb: string | null;
}

export interface CityInfo {
  id: string;
  name: string;
  state: string | null;
  slug: string;
  localities: Array<{ id: string; name: string; slug: string }>;
}

export interface PublicSettings {
  currency: string;
  country: string;
  supportEmail: string;
  supportPhone: string;
  taxLabel: string;
  cancellationWindowHours: number;
  payoutScheduleDays: number;
}

export interface Bootstrap {
  categories: Category[];
  cities: CityInfo[];
  content: Record<string, any>;
  publicSettings: PublicSettings;
  stats: { agencyCount: number; offerCount: number };
  testimonials: Array<{ id: string; name: string; role: string | null; city: string | null; quote: string; rating: number; isPlaceholder: boolean }>;
  faqs: Array<{ id: string; question: string; answer: string }>;
}

interface AppState {
  ready: boolean;
  user: SessionUser | null;
  agency: AgencyBrief | null;
  unread: number;
  boot: Bootstrap | null;
  city: string; // selected city slug ("all" = everywhere)
  setCity: (slug: string) => void;
  refreshSession: () => Promise<void>;
  refreshBoot: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [agency, setAgency] = useState<AgencyBrief | null>(null);
  const [unread, setUnread] = useState(0);
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [city, setCityState] = useState<string>("all");

  useEffect(() => {
    const saved = window.localStorage.getItem("ms_city");
    if (saved) setCityState(saved);
  }, []);

  const setCity = useCallback((slug: string) => {
    setCityState(slug);
    window.localStorage.setItem("ms_city", slug);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const me = await api.get<{ user: SessionUser | null; agency: AgencyBrief | null; unread: number }>("/api/auth/me");
      setUser(me.user);
      setAgency(me.agency);
      setUnread(me.unread ?? 0);
    } catch {
      setUser(null);
      setAgency(null);
    }
  }, []);

  const refreshBoot = useCallback(async () => {
    const b = await api.get<Bootstrap>("/api/public/bootstrap");
    setBoot(b);
  }, []);

  const signOut = useCallback(async () => {
    await api.post("/api/auth/signout");
    setUser(null);
    setAgency(null);
    setUnread(0);
  }, []);

  useEffect(() => {
    Promise.all([refreshSession(), refreshBoot().catch(() => null)])
      .catch(() => null)
      .finally(() => setReady(true));
  }, [refreshSession, refreshBoot]);

  const value = useMemo<AppState>(
    () => ({ ready, user, agency, unread, boot, city, setCity, refreshSession, refreshBoot, signOut }),
    [ready, user, agency, unread, boot, city, setCity, refreshSession, refreshBoot, signOut]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
