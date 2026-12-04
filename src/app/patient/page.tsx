"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Download,
  KeyRound,
  Loader2,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";
import { BotanicalMark } from "@/components/BotanicalMark";
import { LanguageDropdown } from "@/components/LanguageDropdown";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface SavedParent {
  code: string;
  name: string;
}

function PatientPairingGateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPwaLaunch = searchParams.get("pwa") === "1";
  const { lang, t } = useLanguage();
  const isUrdu = lang === "ur";
  const copyFont = isUrdu ? "urdu-copy" : "";

  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [autoResuming, setAutoResuming] = useState(false);
  const [savedParent, setSavedParent] = useState<SavedParent | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    try {
      const savedCode = localStorage.getItem("sehatsaathi:paired_code");
      const savedName = localStorage.getItem("sehatsaathi:paired_name") || "";
      if (savedCode) {
        if (isPwaLaunch) {
          setAutoResuming(true);
          router.replace(`/p/${encodeURIComponent(savedCode)}`);
          return;
        }
        setSavedParent({ code: savedCode, name: savedName });
      }
    } catch {
      // Ignore storage read errors
    }
  }, [isPwaLaunch, router]);

  async function verifyAndPair(rawCode: string) {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setErrorMsg(
        isUrdu
          ? "براہ کرم خاندانی پیئرنگ کوڈ درج کریں۔"
          : lang === "roman"
            ? "Meharbani farma kar Family Pairing Code darj karein."
            : "Please enter your Family Pairing Code."
      );
      return;
    }

    setChecking(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/dashboard?patientId=${encodeURIComponent(clean)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.patient?.id) {
        setErrorMsg(
          isUrdu
            ? `کوڈ "${clean}" درست نہیں ملا۔ براہ کرم اپنے اہلِ خانہ سے درست کوڈ معلوم کریں۔`
            : lang === "roman"
              ? `Code "${clean}" nahi mila. Apne ghar walon se sahi code check karein.`
              : `Pairing code "${clean}" was not found. Please check with your family caregiver.`
        );
        return;
      }

      const targetCode = data.patient.pairing_code || clean;
      try {
        localStorage.setItem("sehatsaathi:paired_code", targetCode);
        if (data.patient.name) {
          localStorage.setItem("sehatsaathi:paired_name", data.patient.name);
        }
      } catch {
        // Ignore storage write errors
      }
      router.push(`/p/${encodeURIComponent(targetCode)}`);
    } catch {
      setErrorMsg(
        isUrdu
          ? "انٹرنیٹ یا سرور سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔"
          : lang === "roman"
            ? "Connection ka masla aa raha hai. Dobara koshish karein."
            : "Could not verify pairing code right now. Please try again."
      );
    } finally {
      setChecking(false);
    }
  }

  function clearSavedDevice() {
    try {
      localStorage.removeItem("sehatsaathi:paired_code");
      localStorage.removeItem("sehatsaathi:paired_name");
    } catch {
      // Ignore storage errors
    }
    setSavedParent(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void verifyAndPair(code);
  }

  if (autoResuming) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FCFAF8] px-4 text-[#28030F]">
        <Loader2 className="h-7 w-7 animate-spin text-[#28030F]" />
        <p className={`mt-3 text-sm font-medium text-[#755760] ${copyFont}`}>
          {isUrdu ? "آپ کا صحت ساتھی کھل رہا ہے..." : "Opening SehatSaathi..."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FCFAF8] bg-dot-subtle text-[#28030F]" dir="ltr">
      {/* Isolated Minimal Elderly Header — LTR-locked, Zero SaaS Links */}
      <header className="border-b border-[#EAE3DC] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#EAE3DC] bg-white shadow-heidi-xs">
              <BotanicalMark size={16} />
            </span>
            <span className="font-editorial text-lg font-medium tracking-tight text-[#28030F]">
              {t.brand.name}
            </span>
          </Link>

          <LanguageDropdown variant="icon" />
        </div>
      </header>

      {/* Centered Serene Pairing Gate Card */}
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-4">
          {savedParent && (
            <div className="rounded-2xl border border-[#C4DFC9] bg-[#EAF4EC]/80 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-[11px] font-semibold uppercase tracking-wider text-[#2B6433] ${copyFont}`}>
                    {isUrdu
                      ? "محفوظ ڈیوائس"
                      : lang === "roman"
                        ? "Saved Parent Device"
                        : "Saved on This Phone"}
                  </p>
                  <p className="mt-0.5 truncate text-base font-semibold text-[#28030F]">
                    {savedParent.name || savedParent.code}{" "}
                    <span className="font-data text-xs text-[#2B6433]">
                      ({savedParent.code})
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={clearSavedDevice}
                    title="Clear saved parent"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE7E0] bg-white text-[#755760] hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <Link
                    href={`/p/${encodeURIComponent(savedParent.code)}`}
                    className={`inline-flex items-center gap-1.5 rounded-xl bg-[#2B6433] px-4 py-2 text-xs font-semibold text-white hover:bg-[#225029] ${copyFont}`}
                  >
                    <span>
                      {isUrdu
                        ? "کھولیں"
                        : lang === "roman"
                          ? "Open"
                          : "Resume"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          <div
            dir={isUrdu ? "rtl" : "ltr"}
            className={`rounded-[24px] border border-[#EAE3DC] bg-white p-7 shadow-heidi-sm sm:p-8 ${
              isUrdu ? "text-right" : "text-left"
            }`}
          >
            <div className="mb-5 flex items-center justify-between">
              <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#2B6433] ${copyFont}`}>
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {isUrdu
                    ? "محفوظ خاندانی رابطہ"
                    : lang === "roman"
                      ? "Mehfooz Family Pairing"
                      : "Private Family Pairing"}
                </span>
              </span>
              <ShieldCheck className="h-5 w-5 text-[#2B6433]" />
            </div>

            <h1
              className={
                isUrdu
                  ? "urdu-display text-3xl text-[#28030F]"
                  : "font-editorial text-3xl leading-tight text-[#28030F] sm:text-4xl"
              }
            >
              {t.patient.pairingTitle}
            </h1>
            <p className={`mt-2.5 text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
              {t.patient.pairingSubtitle}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="family-pairing-code"
                  className={`mb-2 block text-xs font-semibold uppercase tracking-wider text-[#6F5A60] ${copyFont}`}
                >
                  {isUrdu
                    ? "خاندانی کوڈ"
                    : lang === "roman"
                      ? "Family Code"
                      : "Family Pairing Code"}
                </label>
                <input
                  id="family-pairing-code"
                  dir="ltr"
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={t.patient.pairingPlaceholder}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="font-data w-full rounded-xl border border-[#EAE3DC] bg-[#F6F2ED]/60 px-4 py-4 text-center text-2xl font-semibold tracking-[0.2em] text-[#28030F] uppercase outline-none transition placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9E8B90] focus:border-[#28030F] focus:bg-white"
                />
              </div>

              {errorMsg && (
                <div className={`rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 ${copyFont}`}>
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={checking}
                className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#28030F] px-5 text-sm font-semibold text-[#FCFAF8] shadow-heidi-xs transition hover:bg-[#3A0A1A] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${copyFont}`}
              >
                <span>
                  {checking
                    ? isUrdu
                      ? "تصدیق ہو رہی ہے..."
                      : lang === "roman"
                        ? "Tasdeeq ho rahi hai..."
                        : "Verifying code..."
                    : t.patient.pairingButton}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </form>

            {/* Clear PWA Install Tip */}
            <div className="mt-6 rounded-2xl border border-[#EAE3DC] bg-[#F6F2ED]/70 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#28030F]">
                <Smartphone className="h-4 w-4 text-[#2B6433]" />
                <span className={copyFont}>
                  {isUrdu
                    ? "ہوم اسکرین پر ایپ کی طرح انسٹال کریں"
                    : lang === "roman"
                      ? "Phone mein App ki tarha install karein"
                      : "Install as Standalone Parent App"}
                </span>
              </div>
              <p className={`text-xs leading-relaxed text-[#6F5A60] ${copyFont}`}>
                {isUrdu
                  ? "کوڈ لگانے کے بعد اوپر Install App دبائیں یا Safari/Chrome مینو سے Add to Home Screen منتخب کریں۔"
                  : lang === "roman"
                    ? "Code lagane ke baad andar 'Install App' dabaein ya browser menu se 'Add to Home Screen' kar dein — koi login nahi chahie hoga."
                    : "Once paired inside, tap Install App (or Add to Home Screen in Safari/Chrome) so parents launch straight into Urdu voice chat."}
              </p>
              <div className={`flex items-center gap-1.5 pt-0.5 text-[11px] font-medium text-[#2B6433] ${copyFont}`}>
                <Download className="h-3.5 w-3.5" />
                <span>
                  {isUrdu
                    ? "آف لائن شیل اور براہ راست اردو آواز کے ساتھ تیار"
                    : lang === "roman"
                      ? "PWA Tayyar · Direct Urdu Voice App"
                      : "PWA Ready · Offline Shell + Live Urdu Audio"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function PatientPairingGatePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FCFAF8] text-sm text-[#755760]">
          Loading SehatSaathi Parent App...
        </div>
      }
    >
      <PatientPairingGateContent />
    </Suspense>
  );
}
