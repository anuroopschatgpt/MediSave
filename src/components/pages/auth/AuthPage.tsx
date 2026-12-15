"use client";

import * as React from "react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import {
  Apple, ArrowLeft, ArrowRight, Camera, Chrome, Check, Eye, EyeOff, Info, KeyRound, Loader2,
  Mail, Phone, ShieldCheck, Store, UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/client/api";
import { navigate, useHashRoute } from "@/lib/client/router";
import { useApp } from "@/lib/client/store";
import { BrandLogo } from "@/components/brand";
import { BRAND } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

// ─── Auth: sign in / sign up (customer & agency partner) ─────────────────────
// Signup is a client-side step wizard matching the storyboard: Choose Role →
// Create Account → Verify (OTP) → Complete Profile. The signup POST fires after
// OTP verification (customer path only); the provider path submits directly
// from the account form exactly as before.

type Mode = "signin" | "signup";
type RoleTab = "CUSTOMER" | "AGENCY";
type SignupStep = 1 | 2 | 3 | 4;

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  agencyName?: string;
  category?: string;
  city?: string;
  general?: string;
}

const DEMO_ACCOUNTS = [
  { label: "Customer", email: "priya.sharma@example.com", password: "Customer@123", icon: UserRound },
  { label: "Admin", email: "admin@medisave.example", password: "Admin@123", icon: ShieldCheck },
  { label: "Agency partner", email: "partner2@lifeline.example.com", password: "Partner@123", icon: Store },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[6-9]\d{9}$/;

const ROLE_CARDS: Array<{ key: RoleTab; img: string; alt: string; title: string; sub: string }> = [
  { key: "CUSTOMER", img: "/images/onboard-patient.png", alt: "Smiling Indian woman patient in a printed kurti", title: "I'm a Patient", sub: "Find care & save" },
  { key: "AGENCY", img: "/images/onboard-provider.png", alt: "Handsome Indian male doctor in a white coat", title: "I'm a Provider", sub: "Grow your practice" },
];

const GENDERS = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "OTHER", label: "Other" },
];

function normalisePhone(raw: string): string {
  return raw.replace(/[\s-]/g, "").replace(/^\+91/, "").replace(/^91(?=\d{10}$)/, "");
}

/** Route a 422 server message to the matching field where possible */
function mapServerErrors(message: string): FieldErrors {
  const m = message.toLowerCase();
  if (m.includes("password")) return { password: message };
  if (m.includes("mobile") || m.includes("phone")) return { phone: message };
  if (m.includes("email")) return m.includes("exists") ? { email: message, general: message } : { email: message };
  if (m.includes("name")) return { name: message };
  return { general: message };
}

function homeForRole(role: string): string {
  if (role === "AGENCY") return "/partner";
  if (role === "ADMIN") return "/admin";
  return "/";
}

/** Soft decorative medical cross (reference medisave4 — low-opacity, non-interactive) */
function CrossDecor({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden focusable="false" className={className}>
      <path d="M36 6h28a6 6 0 0 1 6 6v18h18a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H70v18a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V70H12a6 6 0 0 1-6-6V36a6 6 0 0 1 6-6h18V12a6 6 0 0 1 6-6Z" />
    </svg>
  );
}

const slideVariants = {
  enter: (dir: number) => ({ x: dir >= 0 ? 72 : -72, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir >= 0 ? -72 : 72, opacity: 0 }),
};

export default function AuthPage({ mode }: { mode: Mode }) {
  const { ready, user, boot, refreshSession } = useApp();
  const route = useHashRoute();
  const nextParam = route.query.get("next");
  const roleParam = route.query.get("role");
  const switchParams = React.useMemo(() => {
    const p = new URLSearchParams();
    if (nextParam) p.set("next", nextParam);
    if (roleParam) p.set("role", roleParam);
    const qs = p.toString();
    return qs ? `?${qs}` : "";
  }, [nextParam, roleParam]);

  // Customer signup POST happens after OTP — once it succeeds we suppress the
  // "already signed in" redirect so the profile step can render.
  const suppressRedirect = React.useRef(false);

  // Already signed in → leave immediately (unchanged behaviour)
  React.useEffect(() => {
    if (ready && user && !suppressRedirect.current) navigate(nextParam ?? homeForRole(user.role), { replace: true });
  }, [ready, user]);

  const isSignup = mode === "signup";
  const [signupStep, setSignupStep] = React.useState<SignupStep>(1);
  const [roleTab, setRoleTab] = React.useState<RoleTab>(roleParam === "AGENCY" || roleParam === "agency" ? "AGENCY" : "CUSTOMER");
  const [slideDir, setSlideDir] = React.useState(1);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [emailConsent, setEmailConsent] = React.useState(true);
  const [whatsappConsent, setWhatsappConsent] = React.useState(false);
  const [consentsOpen, setConsentsOpen] = React.useState(false);
  const [agencyName, setAgencyName] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("");
  const [cityId, setCityId] = React.useState("");
  const [addressLine1, setAddressLine1] = React.useState("");
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [conflict, setConflict] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  // OTP verification (visual gate — demo only, no SMS is sent)
  const [otp, setOtp] = React.useState("");
  const [resendIn, setResendIn] = React.useState(30);

  // Profile completion (step 4)
  const [profileCity, setProfileCity] = React.useState(BRAND.serviceCity);
  const [profileAge, setProfileAge] = React.useState("");
  const [profileGender, setProfileGender] = React.useState("");
  const [savingProfile, setSavingProfile] = React.useState(false);

  // Filled storyboard inputs: borderless #F3F7F4 rounded-2xl, placeholder-only labels
  const fieldCls = "h-12 rounded-2xl border-0 bg-secondary text-base placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary";

  // Focus the step heading when the wizard moves (keyboard + SR parity with checkout)
  const firstStepRender = React.useRef(true);
  React.useEffect(() => {
    if (!isSignup) return;
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    document.getElementById("auth-step-heading")?.focus({ preventScroll: true });
  }, [signupStep, isSignup]);

  // Resend-code countdown (client-side only)
  React.useEffect(() => {
    if (signupStep !== 3 || resendIn <= 0) return;
    const t = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [signupStep, resendIn]);

  function validateSignIn(): boolean {
    const e: FieldErrors = {};
    if (!EMAIL_RE.test(email.trim())) e.email = "Enter a valid email address.";
    if (password.length < 1) e.password = "Enter your password.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateSignUp(): boolean {
    const e: FieldErrors = {};
    if (name.trim().length < 2) e.name = "Please enter your full name.";
    if (!EMAIL_RE.test(email.trim())) e.email = "Enter a valid email address.";
    if (!PHONE_RE.test(normalisePhone(phone))) e.phone = "Enter a valid 10-digit Indian mobile number.";
    if (password.length < 8) e.password = "Password must be at least 8 characters.";
    if (roleTab === "AGENCY") {
      if (agencyName.trim().length < 2) e.agencyName = "Please enter your agency's name.";
      if (!categoryId) e.category = "Select a category.";
      if (!cityId) e.city = "Select a city.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submitSignIn(ev: React.FormEvent) {
    ev.preventDefault();
    setConflict(false);
    if (!validateSignIn()) return;
    setLoading(true);
    try {
      const res = await api.post<{ user: { id: string; name: string; role: string } }>("/api/auth/signin", {
        email: email.trim(),
        password,
      });
      await refreshSession();
      toast.success(`Welcome back, ${res.user.name.split(" ")[0]}`);
      navigate(nextParam ?? homeForRole(res.user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrors({ general: "Invalid email or password." });
      } else if (err instanceof ApiError) {
        setErrors(mapServerErrors(err.message));
      } else {
        setErrors({ general: "Something went wrong. Please try again." });
      }
    } finally {
      setLoading(false);
    }
  }

  // Provider path — the signup POST fires directly from the account form
  // (same payload, same endpoint, same navigation as before).
  async function submitAgencySignUp(ev: React.FormEvent) {
    ev.preventDefault();
    setConflict(false);
    if (!validateSignUp()) return;
    setLoading(true);
    try {
      const res = await api.post<{ user: { id: string; name: string; role: string } }>("/api/auth/signup", {
        role: "AGENCY",
        name: name.trim(),
        email: email.trim(),
        phone: normalisePhone(phone),
        password,
        emailConsent,
        whatsappConsent,
        agency: {
          name: agencyName.trim(),
          categoryId,
          cityId,
          addressLine1: addressLine1.trim(),
          phone: normalisePhone(phone),
        },
      });
      await refreshSession();
      if (res.user.role === "AGENCY") {
        toast.success("Application started — complete your profile");
        navigate(nextParam ?? "/partner", { replace: true });
      } else {
        toast.success(`Welcome to MediSave, ${res.user.name.split(" ")[0]}`);
        navigate(nextParam ?? "/", { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors(mapServerErrors(err.message));
        setConflict(true);
      } else if (err instanceof ApiError && (err.status === 422 || err.status === 400)) {
        setErrors(mapServerErrors(err.message));
      } else if (err instanceof ApiError) {
        setErrors({ general: err.message });
      } else {
        setErrors({ general: "Something went wrong. Please try again." });
      }
    } finally {
      setLoading(false);
    }
  }

  // Step 2 → Step 3 (customer): client-side validation only, no network call.
  function continueToVerify(ev: React.FormEvent) {
    ev.preventDefault();
    setConflict(false);
    if (!validateSignUp()) return;
    setOtp("");
    setResendIn(30);
    setSignupStep(3);
  }

  // Step 3: the EXISTING signup POST now fires here — same endpoint, same
  // payload and validation as before; only the sequencing changed.
  async function verifyAndCreateAccount(ev?: React.FormEvent) {
    ev?.preventDefault();
    if (otp.length !== 6) {
      toast.error("Enter the 6-digit code to continue.");
      return;
    }
    setConflict(false);
    if (!validateSignUp()) {
      setSignupStep(2);
      return;
    }
    setLoading(true);
    try {
      const res = await api.post<{ user: { id: string; name: string; role: string } }>("/api/auth/signup", {
        role: "CUSTOMER",
        name: name.trim(),
        email: email.trim(),
        phone: normalisePhone(phone),
        password,
        emailConsent,
        whatsappConsent,
      });
      await refreshSession();
      suppressRedirect.current = true;
      setErrors({});
      toast.success(`Welcome to MediSave, ${res.user.name.split(" ")[0]}`);
      setSignupStep(4);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 409 || err.status === 422 || err.status === 400)) {
        setErrors(mapServerErrors(err.message));
        if (err.status === 409) setConflict(true);
        setSignupStep(2);
      } else if (err instanceof ApiError) {
        setErrors({ general: err.message });
      } else {
        setErrors({ general: "Something went wrong. Please try again." });
      }
    } finally {
      setLoading(false);
    }
  }

  function resendCode() {
    if (resendIn > 0) return;
    setResendIn(30);
    toast.info("Demo mode: no SMS sent");
  }

  // Step 4: persist profile (existing endpoint, extended with age/gender).
  // A save failure never blocks entry.
  async function submitProfile(ev: React.FormEvent) {
    ev.preventDefault();
    const ageNum = profileAge.trim() ? Number(profileAge) : undefined;
    if (ageNum !== undefined && (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120)) {
      toast.error("Please enter a valid age.");
      return;
    }
    setSavingProfile(true);
    try {
      await api.put("/api/customer/profile", {
        name: name.trim(),
        city: profileCity,
        ...(ageNum !== undefined ? { age: ageNum } : {}),
        ...(profileGender ? { gender: profileGender } : {}),
      });
      await refreshSession();
      toast.success("Profile updated — you're all set");
    } catch {
      toast.error("We couldn't save your profile details — you can finish this anytime in your account.");
    } finally {
      setSavingProfile(false);
      navigate(nextParam ?? "/", { replace: true });
    }
  }

  function quickFill(acc: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(acc.email);
    setPassword(acc.password);
    setErrors({});
    toast(`${acc.label} credentials filled — press Sign in`);
  }

  const errorBanner = errors.general ? (
    <div role="alert" className="mb-4 rounded-2xl border border-red-100 bg-red-50 px-3.5 py-3 text-sm text-red-700">
      {errors.general}
      {conflict && (
        <>
          {" "}
          <button
            type="button"
            onClick={() => navigate(`/signin${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ""}`)}
            className="font-semibold text-primary underline underline-offset-2"
          >
            Sign in instead
          </button>
        </>
      )}
    </div>
  ) : null;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-white px-5 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))]">
      {/* ── Top bar: back (signup) or logo (signin) ─────────────────────────── */}
      {isSignup && signupStep >= 1 && (
        <button
          type="button"
          onClick={() => (signupStep === 1 ? navigate("/") : setSignupStep((s) => (s === 3 ? 2 : 1) as SignupStep))}
          aria-label="Go back"
          className="pressable grid h-10 w-10 place-items-center rounded-full bg-secondary text-ink transition hover:bg-accent"
        >
          <ArrowLeft className="h-4.5 w-4.5" aria-hidden />
        </button>
      )}

      {/* ── SIGN IN ─────────────────────────────────────────────────────────── */}
      {!isSignup && (
        <>
          <div className="mb-7 mt-2 flex flex-col items-center text-center">
            <button onClick={() => navigate("/")} aria-label="Go to MediSave home" className="pressable rounded-2xl">
              <BrandLogo size="lg" />
            </button>
            <h1 className="navy-heading mt-5 text-2xl sm:text-3xl">Welcome back</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in to access your vouchers, bookings and saved offers.
            </p>
          </div>

          <div className="card-soft p-5 sm:p-6">
            {errorBanner}
            <form onSubmit={submitSignIn} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="auth-email" className="sr-only">Email</Label>
                <Input
                  id="auth-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn(fieldCls, errors.email && "border border-red-300 focus-visible:ring-red-200")}
                  aria-invalid={!!errors.email}
                />
                {errors.email && <p className="text-xs text-red-600">{errors.email}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="auth-password" className="sr-only">Password</Label>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPw ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={cn(fieldCls, "pr-12", errors.password && "border border-red-300 focus-visible:ring-red-200")}
                    aria-invalid={!!errors.password}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground transition hover:text-foreground"
                  >
                    {showPw ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-red-600">{errors.password}</p>}
              </div>

              <Button type="submit" disabled={loading} className="h-12 w-full rounded-full text-base font-semibold">
                {loading ? (
                  <>
                    <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden /> Signing in…
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-muted-foreground">
              New to MediSave?{" "}
              <button onClick={() => navigate(`/signup${switchParams}`)} className="font-semibold text-primary hover:underline">
                Sign Up
              </button>
            </p>
          </div>

          <div className="mt-6 rounded-2xl bg-secondary p-4 sm:p-5">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <KeyRound className="h-3.5 w-3.5" /> Demo accounts — replace before launch
            </p>
            <div className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <div key={acc.email} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{acc.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{acc.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => quickFill(acc)}
                    className="pressable min-h-11 shrink-0 rounded-full border border-border bg-white px-4 text-sm font-semibold text-primary transition hover:bg-accent"
                  >
                    Fill
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── SIGN UP WIZARD ──────────────────────────────────────────────────── */}
      {isSignup && (
        <div className="mt-4">
          {errorBanner}

          {/* Step 1 — Choose Your Role (storyboard S3) */}
          {signupStep === 1 && (
            <motion.div key="role" initial="enter" animate="center" exit="exit" custom={slideDir} variants={slideVariants} transition={{ duration: 0.25, ease: "easeOut" }}>
              <h1 id="auth-step-heading" tabIndex={-1} className="text-2xl font-bold tracking-tight text-ink outline-none">
                Choose Your Role
              </h1>
              <div role="radiogroup" aria-label="Account type" className="mt-5 space-y-3.5">
                {ROLE_CARDS.map((r) => {
                  const selected = roleTab === r.key;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        if (roleTab === r.key) {
                          // Tapping the already-selected card advances (fast path)
                          setErrors({});
                          setConflict(false);
                          setSignupStep(2);
                          return;
                        }
                        setRoleTab(r.key);
                        setErrors({});
                        setConflict(false);
                      }}
                      className={cn(
                        "pressable flex h-[132px] w-full items-center justify-between gap-4 rounded-2xl border bg-white p-4 text-left transition",
                        selected ? "border-primary bg-accent" : "border-border hover:border-primary/40"
                      )}
                    >
                      <span className="flex min-w-0 flex-col items-start gap-1.5">
                        <span className="text-lg font-bold text-ink">{r.title}</span>
                        <span className="text-sm text-muted-foreground">{r.sub}</span>
                        <span
                          aria-hidden
                          className={cn(
                            "mt-1 grid h-6 w-6 place-items-center rounded-full border-2 transition",
                            selected ? "border-primary bg-primary text-white" : "border-border"
                          )}
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </span>
                      <img
                        src={r.img}
                        alt={r.alt}
                        className="h-full w-24 shrink-0 rounded-xl object-cover"
                        loading="lazy"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Advance CTA (ink pill — storyboard dark button) */}
              <Button
                type="button"
                onClick={() => setSignupStep(2)}
                className="pressable mt-6 min-h-13 w-full rounded-full bg-ink text-base font-semibold text-white hover:bg-ink/90"
              >
                Continue
              </Button>
            </motion.div>
          )}

          {/* Steps 2–4 forms live in a plain white sheet */}
          {signupStep >= 2 && (
            <div className="pt-1">
              {/* Step 2 — Create Account (storyboard S4) */}
              {signupStep === 2 && (
                <motion.div key="account" initial="enter" animate="center" exit="exit" custom={slideDir} variants={slideVariants} transition={{ duration: 0.25, ease: "easeOut" }} className="relative">
                  {/* Soft decorative medical crosses (reference medisave4) */}
                  <CrossDecor className="pointer-events-none absolute -right-7 -top-8 z-0 h-28 w-28 rotate-12 text-[#0071e3]/8" />
                  <CrossDecor className="pointer-events-none absolute -bottom-12 -left-10 z-0 h-36 w-36 -rotate-12 text-[#0071e3]/8" />

                  <h1
                    id="auth-step-heading"
                    tabIndex={-1}
                    className={cn(
                      "relative font-bold tracking-tight text-ink outline-none",
                      roleTab === "AGENCY" ? "text-2xl" : "text-[2rem]"
                    )}
                  >
                    {roleTab === "AGENCY" ? "List Your Practice" : "Create Account"}
                  </h1>
                  <p className={cn("relative text-muted-foreground", roleTab === "AGENCY" ? "mt-1.5 text-sm" : "mt-2 text-lg")}>
                    {roleTab === "AGENCY"
                      ? "Start your agency application — it begins in draft and you can finish it from the partner portal."
                      : "Join MediSave to access trusted healthcare offers"}
                  </p>

                  <form onSubmit={roleTab === "AGENCY" ? submitAgencySignUp : continueToVerify} noValidate className="mt-5 space-y-4">
                    <div className="relative space-y-1">
                      <Label htmlFor="su-name" className="sr-only">Full Name</Label>
                      <div className="relative">
                        {roleTab === "CUSTOMER" && (
                          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center" aria-hidden>
                            <UserRound className="h-4.5 w-4.5 text-muted-foreground" />
                          </span>
                        )}
                        <Input
                          id="su-name"
                          autoComplete="name"
                          placeholder="Full Name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className={cn(fieldCls, roleTab === "CUSTOMER" && "pl-11", errors.name && "border border-red-300 focus-visible:ring-red-200")}
                          aria-invalid={!!errors.name}
                        />
                      </div>
                      {errors.name && <p className="text-xs text-red-600">{errors.name}</p>}
                    </div>

                    <div className="relative space-y-1">
                      <Label htmlFor="su-phone" className="sr-only">Mobile Number</Label>
                      <div className="relative">
                        {roleTab === "CUSTOMER" ? (
                          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center" aria-hidden>
                            <Phone className="h-4.5 w-4.5 text-muted-foreground" />
                          </span>
                        ) : (
                          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm font-medium text-muted-foreground">
                            +91
                          </span>
                        )}
                        <Input
                          id="su-phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          placeholder="Mobile Number"
                          maxLength={11}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, ""))}
                          className={cn(fieldCls, roleTab === "CUSTOMER" ? "pl-11" : "pl-12", errors.phone && "border border-red-300 focus-visible:ring-red-200")}
                          aria-invalid={!!errors.phone}
                        />
                      </div>
                      {errors.phone && <p className="text-xs text-red-600">{errors.phone}</p>}
                    </div>

                    <div className="relative space-y-1">
                      <Label htmlFor="su-email" className="sr-only">Email</Label>
                      <div className="relative">
                        {roleTab === "CUSTOMER" && (
                          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center" aria-hidden>
                            <Mail className="h-4.5 w-4.5 text-muted-foreground" />
                          </span>
                        )}
                        <Input
                          id="su-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          placeholder={roleTab === "CUSTOMER" ? "Email (Optional)" : "Email"}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className={cn(fieldCls, roleTab === "CUSTOMER" && "pl-11", errors.email && "border border-red-300 focus-visible:ring-red-200")}
                          aria-invalid={!!errors.email}
                        />
                      </div>
                      {errors.email && <p className="text-xs text-red-600">{errors.email}</p>}
                      <p className="text-[0.6875rem] text-muted-foreground">For your voucher and booking confirmations.</p>
                    </div>

                    <div className="relative space-y-1">
                      <Label htmlFor="su-password" className="sr-only">Password</Label>
                      <div className="relative">
                        {roleTab === "CUSTOMER" && (
                          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center" aria-hidden>
                            <KeyRound className="h-4.5 w-4.5 text-muted-foreground" />
                          </span>
                        )}
                        <Input
                          id="su-password"
                          type={showPw ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Password (min 8 characters)"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className={cn(fieldCls, roleTab === "CUSTOMER" && "pl-11", "pr-12", errors.password && "border border-red-300 focus-visible:ring-red-200")}
                          aria-invalid={!!errors.password}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPw((v) => !v)}
                          aria-label={showPw ? "Hide password" : "Show password"}
                          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground transition hover:text-foreground"
                        >
                          {showPw ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                        </button>
                      </div>
                      {errors.password && <p className="text-xs text-red-600">{errors.password}</p>}
                    </div>

                    {roleTab === "AGENCY" && (
                      <div className="space-y-4 rounded-2xl bg-secondary p-4">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                          <Store className="h-4 w-4 text-primary" /> About your agency
                        </p>
                        <div className="space-y-1.5">
                          <Label htmlFor="su-agency">Agency name</Label>
                          <Input
                            id="su-agency"
                            placeholder="e.g. Apollo Clinic"
                            value={agencyName}
                            onChange={(e) => setAgencyName(e.target.value)}
                            className={cn(fieldCls, errors.agencyName && "border border-red-300 focus-visible:ring-red-200")}
                            aria-invalid={!!errors.agencyName}
                          />
                          {errors.agencyName && <p className="text-xs text-red-600">{errors.agencyName}</p>}
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="su-category">Category</Label>
                            <Select value={categoryId || undefined} onValueChange={setCategoryId}>
                              <SelectTrigger id="su-category" className={cn(fieldCls, errors.category && "border border-red-300")} aria-invalid={!!errors.category}>
                                <SelectValue placeholder="Select category" />
                              </SelectTrigger>
                              <SelectContent>
                                {(boot?.categories ?? []).map((c) => (
                                  <SelectItem key={c.id} value={c.id}>
                                    {c.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {errors.category && <p className="text-xs text-red-600">{errors.category}</p>}
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="su-city">City</Label>
                            <Select value={cityId || undefined} onValueChange={setCityId}>
                              <SelectTrigger id="su-city" className={cn(fieldCls, errors.city && "border border-red-300")} aria-invalid={!!errors.city}>
                                <SelectValue placeholder="Select city" />
                              </SelectTrigger>
                              <SelectContent>
                                {(boot?.cities ?? []).map((c) => (
                                  <SelectItem key={c.id} value={c.id}>
                                    {c.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {errors.city && <p className="text-xs text-red-600">{errors.city}</p>}
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="su-address">Address line</Label>
                          <Input
                            id="su-address"
                            placeholder="Shop / building, street, area"
                            value={addressLine1}
                            onChange={(e) => setAddressLine1(e.target.value)}
                            className={fieldCls}
                          />
                        </div>
                        <p className="rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                          Your agency profile starts in draft. Add details, offers and banking from the partner portal, then submit for
                          verification.
                        </p>
                      </div>
                    )}

                    {/* Communication consents — collapsed to keep the screen clean */}
                    <Collapsible open={consentsOpen} onOpenChange={setConsentsOpen}>
                      <CollapsibleTrigger className="flex min-h-9 w-full items-center justify-between rounded-xl px-1 text-xs font-semibold text-muted-foreground transition hover:text-foreground">
                        Communication preferences (optional)
                        <span aria-hidden>{consentsOpen ? "−" : "+"}</span>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-2 space-y-2.5 rounded-2xl bg-secondary p-4">
                        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-snug text-foreground">
                          <Checkbox
                            checked={emailConsent}
                            onCheckedChange={(v) => setEmailConsent(v === true)}
                            className="mt-0.5"
                            aria-label="Email me offers and booking updates"
                          />
                          <span>
                            Email me offers and booking updates
                            <span className="block text-xs text-muted-foreground">You can change this anytime in Profile.</span>
                          </span>
                        </label>
                        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-snug text-foreground">
                          <Checkbox
                            checked={whatsappConsent}
                            onCheckedChange={(v) => setWhatsappConsent(v === true)}
                            className="mt-0.5"
                            aria-label="Send me updates on WhatsApp"
                          />
                          <span>
                            Send me updates on WhatsApp
                            <span className="block text-xs text-muted-foreground">Voucher codes and reminders.</span>
                          </span>
                        </label>
                      </CollapsibleContent>
                    </Collapsible>

                    <Button
                      type="submit"
                      disabled={loading}
                      className={cn(
                        "pressable w-full rounded-full bg-ink text-base font-semibold text-white",
                        roleTab === "AGENCY" ? "h-[52px] hover:bg-[#0e231b]" : "h-13 hover:bg-ink/90"
                      )}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden />
                          {roleTab === "AGENCY" ? "Starting application…" : "Creating account…"}
                        </>
                      ) : roleTab === "AGENCY" ? (
                        "Start partner application"
                      ) : (
                        <>
                          Create Account <ArrowRight className="h-4.5 w-4.5" aria-hidden />
                        </>
                      )}
                    </Button>
                  </form>

                  {roleTab === "CUSTOMER" && (
                    <>
                      <div className="mt-5 flex items-center gap-3" aria-hidden>
                        <Separator className="flex-1" />
                        <span className="text-xs text-muted-foreground">or continue with</span>
                        <Separator className="flex-1" />
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-3">
                        {[
                          { icon: Apple, label: "Apple" },
                          { icon: Chrome, label: "Google" },
                          { icon: Phone, label: "Phone" },
                        ].map((s) => (
                          <button
                            key={s.label}
                            type="button"
                            aria-label={`Continue with ${s.label} — coming soon`}
                            onClick={() => toast.info("Coming soon")}
                            className="pressable flex h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-border bg-white text-sm font-semibold text-foreground/80 transition hover:bg-secondary"
                          >
                            <s.icon className="h-4 w-4" />
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <p className="mt-5 text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <button onClick={() => navigate(`/signin${switchParams}`)} className="font-semibold text-primary hover:underline">
                      Sign In
                    </button>
                  </p>
                </motion.div>
              )}

              {/* Step 3 — Verify Your Number (storyboard S5; POST fires here) */}
              {signupStep === 3 && (
                <motion.div key="verify" initial="enter" animate="center" exit="exit" custom={slideDir} variants={slideVariants} transition={{ duration: 0.25, ease: "easeOut" }}>
                  <h1 id="auth-step-heading" tabIndex={-1} className="text-2xl font-bold tracking-tight text-ink outline-none">
                    Verify Your Number
                  </h1>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    We've sent a 6-digit code to <span className="font-semibold text-ink">+91 •••••{normalisePhone(phone).slice(-5)}</span>
                  </p>

                  <form onSubmit={verifyAndCreateAccount} noValidate className="mt-6 space-y-5">
                    <InputOTP
                      maxLength={6}
                      value={otp}
                      onChange={setOtp}
                      disabled={loading}
                      aria-label="6-digit verification code"
                      containerClassName="justify-center"
                    >
                      <InputOTPGroup className="gap-2.5">
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                          <InputOTPSlot
                            key={i}
                            index={i}
                            className="h-14 w-12 rounded-2xl border-2 bg-white text-lg font-bold text-ink caret-primary shadow-sm first:rounded-2xl last:rounded-2xl first:border-2 last:border-2 data-[active=true]:border-primary"
                          />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>

                    <p className="text-center text-xs text-muted-foreground">
                      Demo verification — enter any 6 digits (e.g. 123456)
                    </p>

                    <Button
                      type="submit"
                      disabled={otp.length !== 6 || loading}
                      className="pressable h-[52px] w-full rounded-full text-base font-semibold"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden /> Verifying…
                        </>
                      ) : (
                        "Verify & Create Account"
                      )}
                    </Button>
                  </form>

                  <div className="mt-4 text-center">
                    {resendIn > 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Didn't receive code? Resend in{" "}
                        <span className="font-semibold text-primary">{resendIn}s</span>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={resendCode}
                        className="min-h-11 rounded-full px-4 text-sm font-semibold text-primary transition hover:underline"
                      >
                        Didn't receive code? Resend now
                      </button>
                    )}
                  </div>
                </motion.div>
              )}

              {/* Step 4 — Complete Your Profile (storyboard S6) */}
              {signupStep === 4 && (
                <motion.div key="profile" initial="enter" animate="center" exit="exit" custom={slideDir} variants={slideVariants} transition={{ duration: 0.25, ease: "easeOut" }}>
                  <h1 id="auth-step-heading" tabIndex={-1} className="text-center text-2xl font-bold tracking-tight text-ink outline-none">
                    Complete Your Profile
                  </h1>
                  <p className="mt-1.5 text-center text-sm text-muted-foreground">Just a few details so bookings feel personal.</p>

                  <div className="mt-6 flex justify-center">
                    <div className="relative">
                      <img
                        src="/images/avatar-aaranya.png"
                        alt=""
                        aria-hidden
                        className="h-[88px] w-[88px] rounded-full object-cover ring-4 ring-accent"
                      />
                      <span aria-hidden className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-white shadow-md ring-1 ring-border">
                        <Camera className="h-3.5 w-3.5 text-primary" />
                      </span>
                    </div>
                  </div>

                  <form onSubmit={submitProfile} noValidate className="mt-6 space-y-4">
                    <div className="space-y-1">
                      <Label htmlFor="pf-name" className="sr-only">Name</Label>
                      <Input
                        id="pf-name"
                        autoComplete="name"
                        placeholder="Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={fieldCls}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <Label htmlFor="pf-age" className="sr-only">Age</Label>
                        <Input
                          id="pf-age"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={120}
                          placeholder="Age"
                          value={profileAge}
                          onChange={(e) => setProfileAge(e.target.value.replace(/[^\d]/g, ""))}
                          className={fieldCls}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="pf-gender" className="sr-only">Gender</Label>
                        <Select value={profileGender || undefined} onValueChange={setProfileGender}>
                          <SelectTrigger id="pf-gender" className={cn(fieldCls, "border-0")}>
                            <SelectValue placeholder="Gender" />
                          </SelectTrigger>
                          <SelectContent>
                            {GENDERS.map((g) => (
                              <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="pf-city" className="sr-only">City</Label>
                      <Select value={profileCity} onValueChange={setProfileCity}>
                        <SelectTrigger id="pf-city" className={fieldCls}>
                          <SelectValue placeholder="Select your city" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from(new Set([BRAND.serviceCity, ...(boot?.cities ?? []).map((c) => c.name)])).map((c) => (
                            <SelectItem key={c} value={c}>{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                        MediSave currently operates in {BRAND.serviceCity} only. More cities coming soon.
                      </p>
                    </div>

                    <Button type="submit" disabled={savingProfile} className="pressable h-[52px] w-full rounded-full text-base font-semibold">
                      {savingProfile ? (
                        <>
                          <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden /> Saving…
                        </>
                      ) : (
                        "Continue"
                      )}
                    </Button>
                  </form>
                </motion.div>
              )}
            </div>
          )}
        </div>
      )}

      <p className="mt-8 flex items-start justify-center gap-1.5 px-2 text-center text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        MediSave is a healthcare savings platform. We never ask for medical records, symptoms or prescriptions.
      </p>
    </div>
  );
}
