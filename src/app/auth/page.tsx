"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { BotanicalMark } from "@/components/BotanicalMark";
import { LanguageDropdown } from "@/components/LanguageDropdown";
import { useLanguage } from "@/lib/i18n/LanguageContext";

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const modeParam = searchParams.get("mode");
  const { lang, t } = useLanguage();

  const shouldDefaultSignUp =
    modeParam === "signup" || Boolean(nextUrl?.startsWith("/onboarding"));

  const [mode, setMode] = useState<"signin" | "signup">(
    shouldDefaultSignUp ? "signup" : "signin"
  );
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingUser, setExistingUser] = useState<{ full_name?: string } | null>(
    null
  );

  useEffect(() => {
    if (shouldDefaultSignUp) {
      setMode("signup");
    }
    try {
      const raw = localStorage.getItem("sehatsaathi:caregiver");
      if (raw) {
        setExistingUser(JSON.parse(raw) as { full_name?: string });
      }
    } catch {
      // Ignore storage error
    }
  }, [shouldDefaultSignUp]);

  const isUr = lang === "ur";
  const copyFont = isUr ? "urdu-copy" : "";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const endpoint =
        mode === "signup" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "signup"
          ? { fullName, phone, email, password, preferredLang: lang }
          : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        caregiver?: { id: string; full_name: string; phone: string };
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Authentication failed");
      }

      if (data.caregiver) {
        localStorage.setItem(
          "sehatsaathi:caregiver",
          JSON.stringify(data.caregiver)
        );
      }

      router.push(
        nextUrl || (mode === "signup" ? "/onboarding" : "/dashboard")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  const headingText =
    mode === "signup"
      ? isUr
        ? "اپنا فیملی اکاؤنٹ بنائیں"
        : lang === "roman"
          ? "Apna family account banayein"
          : "Create your family account"
      : isUr
        ? "واپس خوش آمدید"
        : lang === "roman"
          ? "Wapas khush amdeed"
          : "Welcome back";

  const subheadingText =
    mode === "signup"
      ? isUr
        ? "والدین کی دوائیاں اور روزانہ نگہداشت منٹوں میں سیٹ کریں۔"
        : lang === "roman"
          ? "Waldain ki dawaiyan aur rozana dekhbhaal minutes mein set karein."
          : "Set up daily medications and Urdu check-ins in minutes."
      : isUr
        ? "فیملی ڈیش بورڈ اور الرٹس دیکھنے کے لیے سائن ان کریں۔"
        : lang === "roman"
          ? "Family dashboard aur alerts dekhne ke liye sign in karein."
          : "Sign in to view vitals, alerts, and daily medication logs.";

  return (
    <div className="flex min-h-[calc(100vh-72px)] flex-col items-center justify-center px-5 py-8 sm:py-12">
      <div className="w-full max-w-[420px] space-y-6">
        {/* Clean Centered Header */}
        <div className="text-center space-y-2.5">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#EAE3DC] bg-white shadow-heidi-xs">
            <BotanicalMark size={18} />
          </div>
          <h1
            className={`text-[#28030F] ${
              isUr
                ? "urdu-display text-[28px] leading-[1.35]"
                : "font-editorial text-[30px] leading-[1.15] tracking-[-0.02em]"
            }`}
          >
            {headingText}
          </h1>
          <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
            {subheadingText}
          </p>
        </div>

        {/* Existing Signed-In Session Shortcut */}
        {existingUser && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAE3DC] bg-white px-4 py-3 shadow-heidi-xs">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#6F5A60]">
                Signed in
              </p>
              <p className="truncate text-xs font-semibold text-[#28030F]">
                {existingUser.full_name || "Caregiver"}
              </p>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#28030F] px-3.5 py-2 text-xs font-medium text-[#FCFAF8] hover:bg-[#3e0b1b]"
            >
              <span>Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Focused Single SaaS Card */}
        <div className="rounded-[24px] border border-[#EAE3DC] bg-white p-6 sm:p-8 shadow-heidi-sm space-y-6">
          {/* Segmented Control */}
          <div className="grid grid-cols-2 rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${copyFont} ${
                mode === "signin"
                  ? "bg-white text-[#28030F] shadow-heidi-xs"
                  : "text-[#6F5A60] hover:text-[#28030F]"
              }`}
            >
              {t.auth.tabSignIn}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${copyFont} ${
                mode === "signup"
                  ? "bg-white text-[#28030F] shadow-heidi-xs"
                  : "text-[#6F5A60] hover:text-[#28030F]"
              }`}
            >
              {t.auth.tabSignUp}
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <label className={`block text-xs font-medium text-[#6F5A60] ${copyFont}`}>
                    {t.auth.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Bilal Tariq"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3.5 text-sm text-[#28030F] placeholder:text-[#9E8B90] transition focus:border-[#28030F] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className={`block text-xs font-medium text-[#6F5A60] ${copyFont}`}>
                    {t.auth.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+92 300 1234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="font-data mt-1.5 h-11 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3.5 text-sm text-[#28030F] placeholder:text-[#9E8B90] transition focus:border-[#28030F] focus:bg-white focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className={`block text-xs font-medium text-[#6F5A60] ${copyFont}`}>
                {t.auth.emailLabel}
              </label>
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3.5 text-sm text-[#28030F] placeholder:text-[#9E8B90] transition focus:border-[#28030F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className={`block text-xs font-medium text-[#6F5A60] ${copyFont}`}>
                {t.auth.passwordLabel}
              </label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] pl-3.5 pr-10 text-sm text-[#28030F] placeholder:text-[#9E8B90] transition focus:border-[#28030F] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#6F5A60] hover:bg-[#F6F2ED] hover:text-[#28030F] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#28030F] px-5 text-sm font-medium text-[#FCFAF8] shadow-heidi-xs transition hover:bg-[#3e0b1b] disabled:opacity-60 cursor-pointer ${copyFont}`}
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {mode === "signup" ? t.auth.signUpBtn : t.auth.signInBtn}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-[#6F5A60]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2B6433] shrink-0" />
            <span className={copyFont}>
              {isUr
                ? "نجی اور انکرپٹڈ فیملی کیئر پورٹل"
                : lang === "roman"
                  ? "Private & encrypted family care portal"
                  : "Private & encrypted family care workspace"}
            </span>
          </div>
        </div>

        {/* Clean Parent Device Entry Pill */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAE3DC] bg-white/80 px-4 py-3">
          <span className={`text-xs text-[#6F5A60] ${copyFont}`}>
            {isUr
              ? "والدین کے فون پر ایپ کھول رہے ہیں؟"
              : lang === "roman"
                ? "Waldain ke phone par app khol rahe hain?"
                : "On your parent's phone?"}
          </span>
          <Link
            href="/patient"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#EAE3DC] bg-[#F6F2ED] px-3 py-1.5 text-xs font-medium text-[#28030F] transition hover:bg-[#EFE8E0] ${copyFont}`}
          >
            <KeyRound className="h-3.5 w-3.5 text-[#2B6433]" />
            <span>{isUr ? "کوڈ درج کریں" : "Enter Code"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CaregiverAuthPage() {
  return (
    <div className="min-h-screen bg-[#FCFAF8] bg-dot-subtle text-[#28030F]" dir="ltr">
      {/* Minimal Focused Top Bar */}
      <header className="mx-auto flex h-[72px] max-w-[1160px] items-center justify-between px-5 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#6F5A60] transition hover:bg-[#F6F2ED] hover:text-[#28030F]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>SehatSaathi</span>
        </Link>
        <LanguageDropdown variant="icon" />
      </header>

      <Suspense
        fallback={
          <div className="mx-auto max-w-md px-5 py-20 text-center text-sm text-[#6F5A60]">
            Loading authentication...
          </div>
        }
      >
        <AuthContent />
      </Suspense>
    </div>
  );
}
