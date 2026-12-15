"use client";

import * as React from "react";
import { Bell, MapPin, Menu, Search, X, LayoutDashboard, Heart, LogOut, CalendarCheck2, Building2, House, Compass, PiggyBank, UserRound, Info } from "lucide-react";
import { toast } from "sonner";
import { BRAND } from "@/config/brand";
import { BrandLogo } from "@/components/brand";
import { navigate, useHashRoute } from "@/lib/client/router";
import { useApp } from "@/lib/client/store";
import { api } from "@/lib/client/api";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// ─── Responsive, auth-aware site navigation ──────────────────────────────────

export function SiteNav() {
  const { user, agency, boot, unread, refreshSession } = useApp();
  const route = useHashRoute();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [notifications, setNotifications] = React.useState<Array<{ id: string; title: string; body: string; link: string | null; readAt: string | null }>>([]);

  React.useEffect(() => setOpen(false), [route.hash]);

  const loadNotifications = React.useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.get<{ notifications: typeof notifications }>("/api/notifications");
      setNotifications(data.notifications);
    } catch { /* ignore */ }
  }, [user]);

  React.useEffect(() => {
    loadNotifications();
  }, [loadNotifications, unread]);

  const submitSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    navigate(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
  };

  const dashboardLink = user?.role === "ADMIN" ? "#/admin" : user?.role === "AGENCY" ? "#/partner" : "#/account";

  return (
    <header className="material-light scroll-edge-b sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <button onClick={() => navigate("/")} aria-label="Go to home" className="pressable-sm rounded-xl">
          <BrandLogo size="md" />
        </button>

        {/* Service city — MediSave v1 operates in Bangalore only (pinned, non-selectable) */}
        <Popover>
          <PopoverTrigger asChild>
            <button className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted-foreground transition hover:bg-secondary active:bg-accent sm:flex" aria-label={`Service city: ${BRAND.serviceCity}. More cities coming soon`}>
              <MapPin className="h-4 w-4 text-primary" />
              <span className="max-w-24 truncate font-medium text-foreground">{BRAND.serviceCity}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-60">
            <p className="flex items-center gap-1.5 text-sm font-semibold"><MapPin className="h-4 w-4 text-primary" /> {BRAND.serviceCity}</p>
            <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              {BRAND.name} currently operates in {BRAND.serviceCity} only. More cities coming soon.
            </p>
          </PopoverContent>
        </Popover>

        {/* Search */}
        <form onSubmit={submitSearch} className="ml-auto hidden flex-1 max-w-sm items-center gap-2 rounded-full border border-border bg-secondary/70 px-3 py-2 md:flex">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search clinics, labs, offers…"
            aria-label="Search healthcare offers"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </form>

        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          {/* Notifications */}
          {user && (
            <Popover>
              <PopoverTrigger asChild>
                <button aria-label="Notifications" className="relative grid h-10 w-10 place-items-center rounded-full transition hover:bg-secondary active:bg-accent active:scale-95">
                  <Bell className="h-5 w-5 text-foreground" />
                  {unread > 0 && (
                    <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-0.5 text-[10px] font-bold text-white">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between border-b px-4 py-3">
                  <p className="text-sm font-semibold">Notifications</p>
                  <button
                    className="inline-flex min-h-11 items-center px-2 text-xs font-semibold text-primary hover:underline"
                    onClick={async () => {
                      await api.post("/api/notifications", { all: true });
                      await refreshSession();
                      loadNotifications();
                    }}
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto scrollbar-thin">
                  {notifications.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up.</p>}
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={async () => {
                        if (!n.readAt) await api.post("/api/notifications", { ids: [n.id] }).catch(() => null);
                        if (n.link) navigate(n.link.replace(/^#/, ""));
                        else loadNotifications();
                      }}
                      className={cn("block w-full border-b px-4 py-3 text-left transition hover:bg-secondary/60", !n.readAt && "bg-accent/40")}
                    >
                      <p className="text-sm font-medium text-foreground">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p>
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="grid h-10 w-10 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground transition active:scale-95" aria-label="Account menu">
                  {user.name.slice(0, 1).toUpperCase()}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate text-sm font-semibold">{user.name}</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {user.role === "CUSTOMER" && (
                  <>
                    <DropdownMenuItem onClick={() => navigate("/account")}><LayoutDashboard className="h-4 w-4" /> My dashboard</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate("/account/bookings")}><CalendarCheck2 className="h-4 w-4" /> My bookings</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate("/account/saved")}><Heart className="h-4 w-4" /> Saved</DropdownMenuItem>
                  </>
                )}
                {user.role === "AGENCY" && (
                  <DropdownMenuItem onClick={() => navigate("/partner")}><Building2 className="h-4 w-4" /> Partner portal {agency?.name ? `· ${agency.name}` : ""}</DropdownMenuItem>
                )}
                {user.role === "ADMIN" && (
                  <DropdownMenuItem onClick={() => navigate("/admin")}><LayoutDashboard className="h-4 w-4" /> Admin portal</DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await signOutNow();
                    toast.success("Signed out");
                    navigate("/");
                  }}
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" className="hidden sm:inline-flex" onClick={() => navigate("/signin")}>Sign in</Button>
              <Button className="rounded-full" onClick={() => navigate("/signin")}>Sign in</Button>
            </>
          )}

          <button className="grid h-10 w-10 place-items-center rounded-full transition hover:bg-secondary active:bg-accent active:scale-95 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile expanded panel */}
      {open && (
        <div className="border-t bg-white px-4 py-4 md:hidden">
          <form onSubmit={submitSearch} className="mb-3 flex items-center gap-2 rounded-xl border border-border bg-secondary/70 px-3 py-2.5">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clinics, labs, offers…" aria-label="Search" className="w-full bg-transparent text-sm outline-none" />
          </form>
          <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2.5 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 text-primary" />
            <span className="font-medium text-foreground">{BRAND.serviceCity}</span>
            <span className="ml-auto text-xs">More cities coming soon</span>
          </div>
        </div>
      )}
    </header>
  );

  async function signOutNow() {
    await api.post("/api/auth/signout");
    await refreshSession();
  }
}

// Mobile bottom tab bar — 5 tabs mirroring the app storyboard
// (Home · Explore · Bookings · Savings · Profile), large touch targets,
// white material-heavy chrome. Active tab = green icon + 11px label.
export function MobileTabBar() {
  const { user } = useApp();
  const route = useHashRoute();
  const isBookings = route.path.startsWith("/booking");
  const isSavings = route.path === "/account/savings";
  const isAccountArea = route.path.startsWith("/account") && !isBookings && !isSavings;
  // Profile tab lands on the account MENU page by default (all sections reachable from there)
  const accountHref = user ? (user.role === "CUSTOMER" ? "/account/menu" : user.role === "AGENCY" ? "/partner" : "/admin") : "/signin";
  const tabs = [
    { href: "/", label: "Home", icon: House, active: route.path === "/" || route.path === "" },
    { href: "/search", label: "Explore", icon: Compass, active: route.path.startsWith("/search") },
    { href: user ? "/account/bookings" : "/signin", label: "Bookings", icon: CalendarCheck2, active: isBookings },
    { href: user ? "/account/savings" : "/signin", label: "Savings", icon: PiggyBank, active: isSavings },
    { href: accountHref, label: "Profile", icon: UserRound, active: isAccountArea || route.path.startsWith("/partner") || route.path.startsWith("/admin") },
  ];
  return (
    <nav aria-label="Primary" className="material-heavy fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {tabs.map((t) => (
          <button key={t.label} onClick={() => navigate(t.href)} aria-current={t.active ? "page" : undefined} className={cn("flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition active:bg-secondary", t.active ? "text-primary" : "text-muted-foreground")}>
            <t.icon className={cn("h-5 w-5", t.active && "stroke-[2.25]")} />
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
