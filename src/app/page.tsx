"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  FileText,
  KeyRound,
  Loader2,
  Mic,
  Minus,
  PhoneCall,
  Play,
  Plus,
  ShieldCheck,
  Smartphone,
  Square,
  Volume2,
} from "lucide-react";
import {
  BriefBentoVisual,
  PwaBentoVisual,
  VisionBentoVisual,
  VoiceBentoVisual,
} from "@/components/BentoIllustrations";
import { BotanicalMark } from "@/components/BotanicalMark";
import { LanguageDropdown } from "@/components/LanguageDropdown";
import { MarketingNav } from "@/components/MarketingNav";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const VOICE_SAMPLES = [
  {
    id: "morning",
    labelEn: "Morning Check-in",
    labelUr: "صبح کا چیک ان",
    labelRoman: "Subah Check-in",
    urduText:
      "السلام علیکم ابا جان! آج آپ کی صبح کی دوائی مکمل ہو گئی ہے اور بلڈ پریشر بھی نارمل ہے۔",
    summaryEn: "Morning dose confirmed · BP 130/82 mmHg",
    summaryRoman: "Subah ki dawai log · BP 130/82 normal",
  },
  {
    id: "meter",
    labelEn: "Meter Scan",
    labelUr: "میٹر اسکین",
    labelRoman: "Meter Scan",
    urduText:
      "آپ کا بلڈ پریشر 148 بٹا 92 محفوظ کر لیا گیا ہے۔ تھوڑا آرام کریں، گھر والوں کو اطلاع مل گئی ہے۔",
    summaryEn: "Reading 148/92 saved · Gentle family note sent",
    summaryRoman: "Reading 148/92 save · Family ko ittila bhej di",
  },
] as const;

export default function MarketingHomePage() {
  const { lang, t } = useLanguage();
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [voicePersona, setVoicePersona] = useState<"Kore" | "Charon">("Kore");
  const [ttsState, setTtsState] = useState<"idle" | "loading" | "playing">(
    "idle"
  );
  const [ttsStatusNote, setTtsStatusNote] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly"
  );
  const [showCompare, setShowCompare] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [activeRolloutStep, setActiveRolloutStep] = useState<0 | 1 | 2>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isUr = lang === "ur";
  const copyFont = isUr ? "urdu-copy" : "";

  function stopPlayback() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function handlePlaySample() {
    if (ttsState === "playing") {
      stopPlayback();
      setTtsState("idle");
      return;
    }
    if (ttsState === "loading") return;

    setTtsState("loading");
    setTtsStatusNote(null);
    const clip = VOICE_SAMPLES[activeClipIdx];

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: clip.urduText,
          provider: "auto",
          geminiVoice: voicePersona,
        }),
      });
      if (!res.ok) throw new Error("TTS failed");
      const latency = res.headers.get("X-TTS-Latency-Ms");
      setTtsStatusNote(latency ? `${latency} ms` : "HD Urdu");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setTtsState("idle");
      };
      setTtsState("playing");
      await audio.play();
    } catch {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(clip.urduText);
          utter.lang = "ur-PK";
          utter.rate = 0.92;
          utter.onend = () => setTtsState("idle");
          utter.onerror = () => setTtsState("idle");
          setTtsStatusNote("Voice preview");
          setTtsState("playing");
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          // Ignore fallback failure
        }
      }
      setTtsState("idle");
    }
  }

  const activeClip = VOICE_SAMPLES[activeClipIdx];

  return (
    <div className="min-h-screen bg-[#FCFAF8] text-[#28030F]" dir="ltr">
      <MarketingNav />

      {/* 1. HERO + SILNA-STYLE FOCAL STAGE */}
      <section className="px-5 pt-14 pb-20 sm:px-8 sm:pt-20 sm:pb-24">
        <div className="mx-auto max-w-[1140px] space-y-14">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <p className={`text-xs font-medium tracking-wide text-[#6F5A60] ${copyFont}`}>
              {t.marketing.pill}
            </p>

            {isUr ? (
              <h1 className="urdu-display text-4xl font-semibold text-[#28030F] sm:text-5xl">
                {t.marketing.heroTitle}
              </h1>
            ) : lang === "roman" ? (
              <h1 className="font-editorial text-5xl leading-[1.08] tracking-[-0.025em] text-[#28030F] sm:text-[60px]">
                Ghar par walidain ki{" "}
                <span className="underline decoration-[#FBF582] decoration-4 underline-offset-4">
                  khamosh
                </span>{" "}
                nigehdasht — har roz.
              </h1>
            ) : (
              <h1 className="font-editorial text-5xl leading-[1.08] tracking-[-0.025em] text-[#28030F] sm:text-[62px]">
                Calm daily vigilance for{" "}
                <span className="underline decoration-[#FBF582] decoration-4 underline-offset-4">
                  aging parents
                </span>{" "}
                at home.
              </h1>
            )}

            <p
              className={`mx-auto max-w-2xl text-[17px] leading-[1.65] text-[#6F5A60] sm:text-[18.5px] ${copyFont}`}
            >
              {t.marketing.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/auth?mode=signup"
                className={`inline-flex h-[46px] items-center gap-2 rounded-xl bg-[#28030F] px-6 text-[14.5px] font-medium text-[#FCFAF8] transition hover:bg-[#3e0b1b] ${copyFont}`}
              >
                <span>{t.marketing.ctaStartTrial}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/patient"
                className={`inline-flex h-[46px] items-center gap-2 rounded-xl border border-[#DFD5CB] bg-white px-5 text-[14.5px] font-medium text-[#28030F] transition hover:bg-[#F6F2ED] ${copyFont}`}
              >
                <KeyRound className="h-4 w-4 text-[#6F5A60]" />
                <span>
                  {isUr
                    ? "والدین کوڈ سے ایپ کھولیں"
                    : lang === "roman"
                      ? "Parent Code Se Kholein"
                      : "Have a Parent Code?"}
                </span>
              </Link>
            </div>
          </div>

          {/* Focal Stage */}
          <div className="relative overflow-hidden rounded-3xl border border-[#EAE3DC] bg-[#F6F2ED] p-5 sm:p-8">
            <div
              className="pointer-events-none absolute inset-x-10 bottom-4 opacity-35 blur-[1px]"
              aria-hidden="true"
            >
              <svg viewBox="0 0 800 120" className="h-24 w-full" fill="none">
                <path
                  d="M0 95 C140 85, 240 60, 380 72 C500 82, 630 35, 800 28"
                  stroke="#C9BCB0"
                  strokeWidth="2"
                />
              </svg>
            </div>

            <div className="relative z-10 grid gap-4 lg:grid-cols-12 items-stretch">
              {/* Left Focal Artifact: Live Interactive Urdu Voice Card */}
              <div className="lg:col-span-7 rounded-2xl border border-[#EAE3DC] bg-white p-6 shadow-heidi-sm flex flex-col justify-between space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1ECE6] pb-3.5">
                  <div className="flex items-center gap-1.5">
                    {VOICE_SAMPLES.map((clip, idx) => (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => {
                          setActiveClipIdx(idx);
                          stopPlayback();
                          setTtsState("idle");
                        }}
                        className={`rounded-lg px-3 py-1 text-xs font-medium transition cursor-pointer ${copyFont} ${
                          activeClipIdx === idx
                            ? "bg-[#28030F] text-white"
                            : "bg-[#F6F2ED] text-[#6F5A60] hover:text-[#28030F]"
                        }`}
                      >
                        {isUr
                          ? clip.labelUr
                          : lang === "roman"
                            ? clip.labelRoman
                            : clip.labelEn}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex rounded-lg bg-[#F6F2ED] p-0.5 text-[11px]">
                    {(["Kore", "Charon"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setVoicePersona(p)}
                        className={`rounded-md px-2.5 py-0.5 font-medium cursor-pointer ${
                          voicePersona === p
                            ? "bg-white text-[#28030F] shadow-heidi-xs"
                            : "text-[#6F5A60]"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <button
                    type="button"
                    onClick={() => void handlePlaySample()}
                    aria-label="Play Urdu voice sample"
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition cursor-pointer ${
                      ttsState === "playing"
                        ? "bg-[#28030F] text-[#FBF582] animate-orb-breathe"
                        : "bg-[#FBF582] text-[#28030F] hover:bg-[#FDF444]"
                    }`}
                  >
                    {ttsState === "loading" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : ttsState === "playing" ? (
                      <Square className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 fill-current ms-0.5" />
                    )}
                  </button>

                  <div className="flex-1 space-y-2 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#6F5A60]">
                      <span
                        dir={isUr ? "rtl" : "ltr"}
                        className={`inline-flex items-center gap-1.5 ${copyFont}`}
                      >
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#28030F]" />
                        <span>
                          {isUr
                            ? "والدین کی اردو آواز سنیں"
                            : lang === "roman"
                              ? "Waldain ki Urdu Awaaz Sunein"
                              : "Listen to Live Urdu Companion"}
                        </span>
                      </span>
                      {ttsStatusNote && (
                        <span className="font-data text-[11px] text-[#8A757B]">
                          {ttsStatusNote}
                        </span>
                      )}
                    </div>
                    <p
                      dir="rtl"
                      className="urdu-copy text-right text-[16px] font-medium text-[#28030F]"
                    >
                      {activeClip.urduText}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FCFAF8] border border-[#EAE3DC] px-3.5 py-2.5 text-xs text-[#6F5A60]">
                  <span className={lang === "roman" ? copyFont : ""}>
                    {lang === "roman"
                      ? activeClip.summaryRoman
                      : activeClip.summaryEn}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[#28030F]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2B6433]" />
                    <span>Synced</span>
                  </span>
                </div>
              </div>

              {/* Right Focal Artifact: Clean Minimal Snapshot */}
              <div className="lg:col-span-5 rounded-2xl border border-[#EAE3DC] bg-white p-6 shadow-heidi-sm flex flex-col justify-between space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p
                      dir={isUr ? "rtl" : "ltr"}
                      className={`text-[11px] font-medium uppercase tracking-wider text-[#8A757B] ${
                        isUr ? "urdu-copy text-right" : ""
                      }`}
                    >
                      {isUr ? "فیملی پورٹل" : "Family Care Portal"}
                    </p>
                    <p className="font-editorial mt-0.5 text-2xl text-[#28030F]">
                      Tariq Mehmood
                    </p>
                  </div>
                  <span
                    dir={isUr ? "rtl" : "ltr"}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#28030F] ${copyFont}`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2B6433]" />
                    <span>{isUr ? "نارمل" : "On track"}</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FCFAF8] border border-[#EAE3DC] p-4">
                    <p
                      dir={isUr ? "rtl" : "ltr"}
                      className={`text-[11px] text-[#6F5A60] ${
                        isUr ? "urdu-copy text-right" : "text-left"
                      }`}
                    >
                      {isUr ? "تازہ بی پی" : "Blood Pressure"}
                    </p>
                    <p className="font-data mt-1 text-2xl font-medium text-[#28030F]">
                      130/82
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FCFAF8] border border-[#EAE3DC] p-4">
                    <p
                      dir={isUr ? "rtl" : "ltr"}
                      className={`text-[11px] text-[#6F5A60] ${
                        isUr ? "urdu-copy text-right" : "text-left"
                      }`}
                    >
                      {isUr ? "دوائیوں کی پابندی" : "Adherence"}
                    </p>
                    <p className="font-data mt-1 text-2xl font-medium text-[#28030F]">
                      92%
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-[#6F5A60] pt-1">
                  <span
                    dir={isUr ? "rtl" : "ltr"}
                    className={`inline-flex items-center gap-1.5 ${copyFont}`}
                  >
                    <Smartphone className="h-3.5 w-3.5 text-[#28030F]" />
                    <span>
                      {isUr
                        ? "بغیر پاسورڈ والدین ایپ"
                        : "Passwordless Parent PWA"}
                    </span>
                  </span>
                  <span className="font-data text-[#28030F]">ABBA-640</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ARCHITECTURAL 2x2 SAAS BENTO ILLUSTRATIONS */}
      <section id="how-it-works" className="px-5 py-16 sm:px-8">
        <div id="parent-pwa" className="mx-auto max-w-[1140px] space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div
              dir={isUr ? "rtl" : "ltr"}
              className={`max-w-xl ${isUr ? "text-right" : "text-left"}`}
            >
              <p className={`text-xs font-medium uppercase tracking-wider text-[#6F5A60] ${copyFont}`}>
                {isUr
                  ? "پی ڈبلیو اے (PWA) اور خاندانی نظام"
                  : lang === "roman"
                    ? "PWA Aur Family System"
                    : "How SehatSaathi Works"}
              </p>
              <h2
                className={`mt-2 text-[#28030F] ${
                  isUr
                    ? "urdu-display text-3xl sm:text-4xl"
                    : "font-editorial text-4xl leading-[1.1] tracking-[-0.02em] sm:text-[42px]"
                }`}
              >
                {t.marketing.howItWorksTitle}
              </h2>
            </div>

            <Link
              href="/patient"
              className={`inline-flex items-center gap-2 rounded-xl border border-[#DFD5CB] bg-white px-4 py-2.5 text-xs font-medium text-[#28030F] hover:bg-[#F6F2ED] ${copyFont}`}
            >
              <KeyRound className="h-3.5 w-3.5 text-[#6F5A60]" />
              <span>
                {isUr
                  ? "والدین کوڈ سے کھولیں"
                  : lang === "roman"
                    ? "Parent Code Kholein"
                    : "Open Parent App"}
              </span>
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-12">
            {/* Card 1 (7 Cols): Voice Bento */}
            <div className="md:col-span-7 flex flex-col justify-between rounded-3xl border border-[#EAE3DC] bg-white p-6 shadow-heidi-xs transition hover:border-[#DFD5CB] hover:shadow-heidi-sm space-y-5">
              <VoiceBentoVisual isUr={isUr} />
              <div
                dir={isUr ? "rtl" : "ltr"}
                className={`space-y-1.5 px-1 ${isUr ? "text-right" : "text-left"}`}
              >
                <h3
                  className={
                    isUr
                      ? "urdu-display text-xl text-[#28030F]"
                      : "font-editorial text-2xl text-[#28030F]"
                  }
                >
                  {isUr
                    ? "آسان اردو صوتی ساتھی"
                    : lang === "roman"
                      ? "Aasaan Urdu Awaaz Saathi"
                      : "Natural Urdu Voice Companion"}
                </h3>
                <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
                  {isUr
                    ? "بزرگوں کو انگریزی مینو یا ٹائپنگ کی ضرورت نہیں — ایک ٹیپ پر اردو میں بات کریں۔"
                    : lang === "roman"
                      ? "Waldain ko English menus ki zaroorat nahi — ek tap par Urdu mein baat karein."
                      : "One tap lets parents speak in natural Urdu about sleep, dizziness, or missed pills."}
                </p>
              </div>
            </div>

            {/* Card 2 (5 Cols): Meter Vision Bento */}
            <div className="md:col-span-5 flex flex-col justify-between rounded-3xl border border-[#EAE3DC] bg-white p-6 shadow-heidi-xs transition hover:border-[#DFD5CB] hover:shadow-heidi-sm space-y-5">
              <VisionBentoVisual />
              <div
                dir={isUr ? "rtl" : "ltr"}
                className={`space-y-1.5 px-1 ${isUr ? "text-right" : "text-left"}`}
              >
                <h3
                  className={
                    isUr
                      ? "urdu-display text-xl text-[#28030F]"
                      : "font-editorial text-2xl text-[#28030F]"
                  }
                >
                  {isUr
                    ? "گھریلو میٹر اور پرچی ریڈر"
                    : lang === "roman"
                      ? "Meter Aur Parchi Reader"
                      : "Existing Meter & Parchi Reader"}
                </h3>
                <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
                  {isUr
                    ? "کسی بھی گھریلو بی پی یا شوگر میٹر کی تصویر بنائیں۔ دھندلی تصویر پر غلط اندازہ نہیں لگتا۔"
                    : lang === "roman"
                      ? "Ghar ki kisi bhi BP ya sugar machine ki photo lein; dhundli photo safely reject hoti hai."
                      : "Reads any home BP monitor or glucometer. Blurry screens safely request a retake."}
                </p>
              </div>
            </div>

            {/* Card 3 (5 Cols): 1-Tap PWA Bento */}
            <div className="md:col-span-5 flex flex-col justify-between rounded-3xl border border-[#EAE3DC] bg-white p-6 shadow-heidi-xs transition hover:border-[#DFD5CB] hover:shadow-heidi-sm space-y-5">
              <PwaBentoVisual />
              <div
                dir={isUr ? "rtl" : "ltr"}
                className={`space-y-1.5 px-1 ${isUr ? "text-right" : "text-left"}`}
              >
                <h3
                  className={
                    isUr
                      ? "urdu-display text-xl text-[#28030F]"
                      : "font-editorial text-2xl text-[#28030F]"
                  }
                >
                  {isUr
                    ? "بغیر پاسورڈ 1-ٹیپ انسٹال"
                    : lang === "roman"
                      ? "1-Tap Parent PWA Install"
                      : "Installable Parent Phone App"}
                </h3>
                <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
                  {isUr
                    ? "واٹس ایپ لنک یا خاندانی کوڈ سے والدین کے فون کی ہوم اسکرین پر ایپ لگ جاتی ہے۔"
                    : lang === "roman"
                      ? "WhatsApp link ya Pairing Code se phone ki home screen par seedha Urdu app lag jati hai."
                      : "Pair with a single code or WhatsApp link and add to Home Screen. Zero passwords."}
                </p>
              </div>
            </div>

            {/* Card 4 (7 Cols): Doctor Brief & 1122 Safety Bento */}
            <div className="md:col-span-7 flex flex-col justify-between rounded-3xl border border-[#EAE3DC] bg-white p-6 shadow-heidi-xs transition hover:border-[#DFD5CB] hover:shadow-heidi-sm space-y-5">
              <BriefBentoVisual />
              <div
                dir={isUr ? "rtl" : "ltr"}
                className={`space-y-1.5 px-1 ${isUr ? "text-right" : "text-left"}`}
              >
                <h3
                  className={
                    isUr
                      ? "urdu-display text-xl text-[#28030F]"
                      : "font-editorial text-2xl text-[#28030F]"
                  }
                >
                  {isUr
                    ? "ڈاکٹر وزٹ بریف اور 1122 تحفظ"
                    : lang === "roman"
                      ? "Doctor Brief Aur 1122 Hifazat"
                      : "1-Page Doctor Summary & 1122 Floor"}
                </h3>
                <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
                  {isUr
                    ? "چودہ دن کی ریڈنگز کا صاف خلاصہ اور شدید خطرے پر براہ راست 1122 ایمرجنسی کال۔"
                    : lang === "roman"
                      ? "14 din ki readings ka 1-page printable summary aur emergency par foran 1122 button."
                      : "Compiles 14 days of vitals into a printable 1-page clinic brief while red-line trends trigger 1122 escalation."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. WHY HOMES NEED THIS — Editorial Sticky 5 + 7 Before/After Ledger */}
      <section className="px-5 py-16 sm:px-8">
        <div className="mx-auto grid max-w-[1140px] gap-10 lg:grid-cols-12 items-start">
          <div
            dir={isUr ? "rtl" : "ltr"}
            className={`lg:col-span-5 lg:sticky lg:top-24 space-y-4 ${
              isUr ? "text-right" : "text-left"
            }`}
          >
            <p className={`text-xs font-semibold uppercase tracking-wider text-[#6F5A60] ${copyFont}`}>
              {isUr
                ? "گھریلو ضرورت"
                : lang === "roman"
                  ? "Gharano ki Zaroorat"
                  : "Why Homes Need This"}
            </p>
            <h2
              className={`text-[#28030F] ${
                isUr
                  ? "urdu-display text-3xl sm:text-4xl"
                  : "font-editorial text-3xl leading-[1.12] tracking-[-0.02em] sm:text-[38px]"
              }`}
            >
              {t.marketing.problemTitle}
            </h2>
            <p className={`text-[15px] leading-relaxed text-[#6F5A60] ${copyFont}`}>
              {t.marketing.problemSubtitle}
            </p>
            <div dir={isUr ? "rtl" : "ltr"} className={`grid grid-cols-2 gap-3 pt-2 ${isUr ? "text-right" : "text-left"}`}>
              <div className="rounded-2xl border border-[#EAE3DC] bg-white p-4">
                <p className="font-data text-2xl font-semibold text-[#28030F]">
                  0
                </p>
                <p className={`mt-0.5 text-xs text-[#6F5A60] ${copyFont}`}>
                  {isUr
                    ? "والدین کے لیے لاگ ان"
                    : lang === "roman"
                      ? "Waldain ke liye logins"
                      : "Logins for parents"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#EAE3DC] bg-white p-4">
                <p className="font-data text-2xl font-semibold text-[#28030F]">
                  {isUr ? "14 دن" : "14 Days"}
                </p>
                <p className={`mt-0.5 text-xs text-[#6F5A60] ${copyFont}`}>
                  {isUr
                    ? "کلینک بریف ریکارڈ"
                    : lang === "roman"
                      ? "Clinic brief history"
                      : "Clinic brief history"}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-[#EAE3DC] rounded-2xl border border-[#EAE3DC] bg-white shadow-heidi-xs">
            {t.marketing.problemPoints.map((pt, idx) => {
              const afterTags = [
                "1-Tap Urdu Voice",
                "Auto Vital Trends",
                "1-Page Clinic PDF",
              ];
              return (
                <div
                  key={pt.num}
                  className="p-6 sm:p-7 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <span className="font-data mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F6F2ED] text-xs font-semibold text-[#28030F]">
                      {pt.num}
                    </span>
                    <div
                      dir={isUr ? "rtl" : "ltr"}
                      className={`min-w-0 flex-1 space-y-1.5 ${
                        isUr ? "text-right" : "text-left"
                      }`}
                    >
                      <h3
                        className={`text-[#28030F] ${
                          isUr
                            ? "urdu-display text-lg"
                            : "font-editorial text-xl tracking-[-0.015em]"
                        }`}
                      >
                        {pt.title}
                      </h3>
                      <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
                        {pt.desc}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 self-start rounded-lg border border-[#EAE3DC] bg-[#FCFAF8] px-2.5 py-1 text-[11px] font-medium text-[#28030F]">
                    → {afterTags[idx % afterTags.length]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. SIMPLE FAMILY ROLLOUT — Interactive Connected Walkthrough */}
      <section className="px-5 py-14 sm:px-8">
        <div className="mx-auto max-w-[1140px] rounded-3xl border border-[#EAE3DC] bg-[#F6F2ED] p-6 sm:p-10 space-y-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div dir={isUr ? "rtl" : "ltr"} className={isUr ? "text-right" : "text-left"}>
              <p className={`text-xs font-semibold uppercase tracking-wider text-[#6F5A60] ${copyFont}`}>
                {isUr
                  ? "آسان خاندانی شروعات"
                  : lang === "roman"
                    ? "Aasaan Family Setup"
                    : "Simple Family Rollout"}
              </p>
              <h2
                className={`mt-1.5 text-[#28030F] ${
                  isUr
                    ? "urdu-display text-3xl sm:text-4xl"
                    : "font-editorial text-3xl tracking-[-0.02em] sm:text-[36px]"
                }`}
              >
                {isUr
                  ? "سیٹ اپ صرف 2 منٹ، روزانہ دیکھ بھال 10 سیکنڈ میں۔"
                  : lang === "roman"
                    ? "Setup sirf 2 minute mein. Rozana khyal sirf 10 second mein."
                    : "Setup takes 2 minutes. Daily care takes 10 seconds."}
              </h2>
            </div>
            <Link
              href="/auth?mode=signup"
              className={`inline-flex items-center gap-1.5 rounded-xl bg-[#28030F] px-4 py-2 text-xs font-medium text-white hover:bg-[#3e0b1b] ${copyFont}`}
            >
              <span>
                {isUr
                  ? "سیٹ اپ شروع کریں"
                  : lang === "roman"
                    ? "4-Step Setup Shuru Karein"
                    : "Start 4-step wizard"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Interactive Stepper Rail */}
          <div className="grid gap-3 md:grid-cols-3">
            {[
              {
                idx: 0 as const,
                step: "01",
                Icon: Smartphone,
                title: isUr
                  ? "والدین کا فون جوڑیں"
                  : lang === "roman"
                    ? "Parent ka phone jorein"
                    : "Pair parent's phone",
                summary: isUr
                  ? "ایک بار نام اور دوائیوں کا وقت لکھیں۔"
                  : lang === "roman"
                    ? "Ek dafa naam aur dawai schedule daalein."
                    : "Add name & daily schedule once.",
              },
              {
                idx: 1 as const,
                step: "02",
                Icon: Mic,
                title: isUr
                  ? "اردو میں بولیں یا میٹر دکھائیں"
                  : lang === "roman"
                    ? "Urdu mein bolein ya meter dikhaein"
                    : "Speak Urdu or snap meter",
                summary: isUr
                  ? "ایک ٹیپ سے دوا اور بی پی/شوگر محفوظ۔"
                  : lang === "roman"
                    ? "Ek tap se dawai aur BP/sugar save ho jata hai."
                    : "One tap logs meds & BP/sugar.",
              },
              {
                idx: 2 as const,
                step: "03",
                Icon: Activity,
                title: isUr
                  ? "فیملی اور ڈاکٹر بریف ہم وقت"
                  : lang === "roman"
                    ? "Family + Doctor Sync"
                    : "Family + doctor sync",
                summary: isUr
                  ? "فوری الرٹس اور پرنٹ ایبل کلینک رپورٹ۔"
                  : lang === "roman"
                    ? "Live alerts aur printable clinic brief."
                    : "Live alerts & printable clinic brief.",
              },
            ].map((item) => {
              const Icon = item.Icon;
              const active = activeRolloutStep === item.idx;
              return (
                <button
                  key={item.step}
                  type="button"
                  dir={isUr ? "rtl" : "ltr"}
                  onClick={() => setActiveRolloutStep(item.idx)}
                  className={`flex items-start gap-3.5 rounded-2xl border p-4 transition cursor-pointer ${
                    isUr ? "text-right" : "text-left"
                  } ${
                    active
                      ? "border-[#28030F] bg-white shadow-heidi-sm"
                      : "border-[#EAE3DC] bg-white/60 hover:bg-white"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      active
                        ? "bg-[#28030F] text-[#FCFAF8]"
                        : "bg-[#F6F2ED] text-[#6F5A60]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-data text-[10px] font-semibold uppercase tracking-wider text-[#8A757B]">
                      {isUr ? `مرحلہ ${item.step}` : `Step ${item.step}`}
                    </p>
                    <p className={`mt-0.5 text-sm font-semibold text-[#28030F] ${copyFont}`}>
                      {item.title}
                    </p>
                    <p className={`mt-0.5 text-xs text-[#6F5A60] ${copyFont}`}>
                      {item.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Preview Strip */}
          <div className="rounded-2xl border border-[#EAE3DC] bg-white p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            {activeRolloutStep === 0 && (
              <>
                <div dir={isUr ? "rtl" : "ltr"} className={`space-y-1.5 max-w-xl ${isUr ? "text-right" : "text-left"}`}>
                  <p className={`text-xs font-semibold uppercase tracking-wider text-[#8A757B] ${copyFont}`}>
                    {isUr
                      ? "مرحلہ 01 · بغیر پاسورڈ رسائی"
                      : lang === "roman"
                        ? "Step 01 · Bina Password Setup"
                        : "Step 01 · Zero-Password Handoff"}
                  </p>
                  <h3 className={isUr ? "urdu-display text-2xl text-[#28030F]" : "font-editorial text-2xl text-[#28030F]"}>
                    {isUr
                      ? "صرف ایک واٹس ایپ لنک بھیجیں — ای میل کی ضرورت نہیں۔"
                      : lang === "roman"
                        ? "Ek WhatsApp link bhejein — parents ko email nahi likhni paregi."
                        : "Send one WhatsApp link. They never type an email."}
                  </h3>
                  <p className={`text-sm text-[#6F5A60] ${copyFont}`}>
                    {isUr
                      ? "ہوم اسکرین پر لگنے کے بعد ایپ خود بخود خاندانی کوڈ یاد رکھتی ہے اور براہ راست اردو آواز میں کھلتی ہے۔"
                      : lang === "roman"
                        ? "Home screen par install hone ke baad app khud family pairing code yaad rakhti hai aur seedha Urdu voice mode mein khulti hai."
                        : "Once installed to their Home Screen, the app remembers your family pairing code automatically and opens straight into Urdu voice mode."}
                  </p>
                </div>
                <div className="shrink-0 rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] px-5 py-4 text-center">
                  <p className={`text-[10px] font-semibold uppercase tracking-wider text-[#8A757B] ${copyFont}`}>
                    {isUr ? "خاندانی کوڈ" : lang === "roman" ? "Pairing Code" : "Pairing Code"}
                  </p>
                  <p className="font-data mt-1 text-2xl font-semibold text-[#28030F]">
                    ABBA-640
                  </p>
                </div>
              </>
            )}
            {activeRolloutStep === 1 && (
              <>
                <div dir={isUr ? "rtl" : "ltr"} className={`space-y-1.5 max-w-xl ${isUr ? "text-right" : "text-left"}`}>
                  <p className={`text-xs font-semibold uppercase tracking-wider text-[#8A757B] ${copyFont}`}>
                    {isUr
                      ? "مرحلہ 02 · اردو بات چیت اور میٹر اسکین"
                      : lang === "roman"
                        ? "Step 02 · Urdu Awaaz aur Meter Scan"
                        : "Step 02 · Spoken Check-ins & Meter OCR"}
                  </p>
                  <h3 className={isUr ? "urdu-display text-2xl text-[#28030F]" : "font-editorial text-2xl text-[#28030F]"}>
                    {isUr
                      ? "والدین قدرتی انداز میں بولیں — کوئی پیچیدہ بٹن نہیں۔"
                      : lang === "roman"
                        ? "Waldain aam lehje mein bolein — koi chhote checkboxes nahi."
                        : "Parents speak naturally — no tiny checkboxes."}
                  </h3>
                  <p className={`text-sm text-[#6F5A60] ${copyFont}`}>
                    {isUr
                      ? "اے آئی پاکستانی اردو سے علامات، نیند اور دوائیوں کی تفصیل سمجھتا ہے اور دھندلی تصویر پر دوبارہ فوٹو مانگتا ہے۔"
                      : lang === "roman"
                        ? "Gemini rozmarra Pakistani Urdu se alamaat, neend aur dawai ka hisaab samajhta hai aur dhundli meter photo ko safely dobara maangta hai."
                        : "Gemini extracts symptoms, sleep quality, and medication adherence from everyday Pakistani Urdu while validating blurry meter photos before logging."}
                  </p>
                </div>
                <div className="shrink-0 rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] px-5 py-4 space-y-1">
                  <p dir="rtl" className="urdu-copy text-right text-sm font-semibold text-[#28030F]">
                    &ldquo;صبح کی گولی کھا لی، سر ہلکا لگ رہا ہے&rdquo;
                  </p>
                  <p className="font-data text-[11px] text-[#6F5A60]">
                    Extracted · Meds Taken · Mild Dizziness
                  </p>
                </div>
              </>
            )}
            {activeRolloutStep === 2 && (
              <>
                <div dir={isUr ? "rtl" : "ltr"} className={`space-y-1.5 max-w-xl ${isUr ? "text-right" : "text-left"}`}>
                  <p className={`text-xs font-semibold uppercase tracking-wider text-[#8A757B] ${copyFont}`}>
                    {isUr
                      ? "مرحلہ 03 · فیملی پورٹل اور ڈاکٹر رپورٹ"
                      : lang === "roman"
                        ? "Step 03 · Caregiver Portal aur Clinic PDF"
                        : "Step 03 · Caregiver Portal & Clinic PDF"}
                  </p>
                  <h3 className={isUr ? "urdu-display text-2xl text-[#28030F]" : "font-editorial text-2xl text-[#28030F]"}>
                    {isUr
                      ? "ہر کلینک وزٹ پر 14 دن کی مکمل رپورٹ ساتھ لے جائیں۔"
                      : lang === "roman"
                        ? "Har doctor appointment mein 14 din ka pakka record sath le jayein."
                        : "Walk into every appointment with 14 days of proof."}
                  </h3>
                  <p className={`text-sm text-[#6F5A60] ${copyFont}`}>
                    {isUr
                      ? "دنیا کے کسی بھی کونے سے والدین کا بی پی اور شوگر گراف دیکھیں اور ایک صفحے کا طبی خلاصہ پرنٹ یا شیئر کریں۔"
                      : lang === "roman"
                        ? "Kahin se bhi waldain ke BP aur sugar graphs dekhein, ek click mein switch karein, aur 1-page doctor summary print ya share karein."
                        : "See multi-day BP and blood sugar curves from anywhere, switch between parents in one click, and print or share a 1-page physician summary."}
                  </p>
                </div>
                <div className="shrink-0 rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] px-5 py-4 text-right">
                  <p className="font-data text-2xl font-semibold text-[#28030F]">
                    130/82 <span className="text-xs font-normal text-[#6F5A60]">mmHg</span>
                  </p>
                  <p className={`text-[11px] text-[#6F5A60] ${copyFont}`}>
                    {isUr ? "14 دن کا اوسط · پی ڈی ایف" : "14-Day Average · Printable PDF"}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 5. CLINICAL GUARDRAILS — Asymmetric 5 + 7 Architecture */}
      <section id="safety" className="px-5 py-16 sm:px-8">
        <div className="mx-auto grid max-w-[1140px] gap-8 lg:grid-cols-12 items-start">
          <div
            dir={isUr ? "rtl" : "ltr"}
            className={`lg:col-span-5 rounded-3xl border border-[#EAE3DC] bg-[#F6F2ED] p-7 space-y-5 ${
              isUr ? "text-right" : "text-left"
            }`}
          >
            <div dir="ltr" className="inline-flex items-center gap-2 rounded-xl border border-[#EAE3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#28030F]">
              <ShieldCheck className="h-4 w-4" />
              <span className={copyFont}>
                {isUr
                  ? "بلٹ ان طبی حفاظتی حدود"
                  : lang === "roman"
                    ? "Built-in Clinical Guardrails"
                    : "Built-in Clinical Guardrails"}
              </span>
            </div>
            <h2
              className={`text-[#28030F] ${
                isUr
                  ? "urdu-display text-3xl"
                  : "font-editorial text-3xl leading-[1.15] tracking-[-0.02em]"
              }`}
            >
              {t.marketing.safetyTitle}
            </h2>
            <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
              {t.marketing.safetySubtitle}
            </p>
            <div dir={isUr ? "rtl" : "ltr"} className={`border-t border-[#EAE3DC] pt-4 text-xs text-[#6F5A60] space-y-1.5 ${isUr ? "text-right" : "text-left"}`}>
              <p className={`font-semibold text-[#28030F] ${copyFont}`}>
                {isUr
                  ? "ایمرجنسی فال بیک پروٹوکول"
                  : lang === "roman"
                    ? "Emergency Fallback Protocol"
                    : "Emergency Fallback Protocol"}
              </p>
              <p className={copyFont}>
                {isUr
                  ? "سینے میں درد، سانس کی شدید تکلیف یا خطرناک ریڈنگ پر فوری ریسکیو 1122 اور خاندانی الرٹ جاری ہوتا ہے۔"
                  : lang === "roman"
                    ? "Seene mein dard, saans phoolne ya khatarnak reading par foran Rescue 1122 aur family alert chalta hai."
                    : "Chest pain, severe breathlessness, or critical readings bypass routine queues and surface 1-tap Rescue 1122 + family alerts."}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {t.marketing.safetyRules.map((rule, idx) => {
              const badges = [
                { icon: Camera, tag: "Retake Shield", badgeCls: "border-[#EAE3DC] bg-[#FCFAF8] text-[#28030F]" },
                { icon: PhoneCall, tag: "1122 Escalation", badgeCls: "border-rose-200 bg-rose-50 text-rose-800" },
                { icon: FileText, tag: "Telemetry Only", badgeCls: "border-[#EAE3DC] bg-[#FCFAF8] text-[#28030F]" },
              ];
              const meta = badges[idx % badges.length];
              const Icon = meta.icon;

              return (
                <div
                  key={rule.title}
                  className="flex flex-col gap-3 rounded-2xl border border-[#EAE3DC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between shadow-heidi-xs"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F2ED] text-[#28030F]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div
                      dir={isUr ? "rtl" : "ltr"}
                      className={`min-w-0 flex-1 space-y-1 ${
                        isUr ? "text-right" : "text-left"
                      }`}
                    >
                      <h3
                        className={`text-[#28030F] ${
                          isUr
                            ? "urdu-display text-lg"
                            : "font-editorial text-lg"
                        }`}
                      >
                        {rule.title}
                      </h3>
                      <p className={`text-xs leading-relaxed text-[#6F5A60] ${copyFont}`}>
                        {rule.desc}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 self-start sm:self-center rounded-lg border px-2.5 py-1 text-[11px] font-medium ${meta.badgeCls}`}
                  >
                    {meta.tag}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. LIGHT, AIRY PKR PRICING */}
      <section id="pricing" className="px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-[1140px] space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div
              dir={isUr ? "rtl" : "ltr"}
              className={`max-w-xl ${isUr ? "text-right" : "text-left"}`}
            >
              <h2
                className={`text-[#28030F] ${
                  isUr
                    ? "urdu-display text-3xl sm:text-4xl"
                    : "font-editorial text-3xl leading-[1.1] tracking-[-0.02em] sm:text-[42px]"
                }`}
              >
                {t.marketing.pricingTitle}
              </h2>
              <p className={`mt-2 text-[16px] text-[#6F5A60] ${copyFont}`}>
                {t.marketing.pricingSubtitle}
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] p-1">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium transition cursor-pointer ${copyFont} ${
                  billingCycle === "monthly"
                    ? "bg-white text-[#28030F] shadow-heidi-xs"
                    : "text-[#6F5A60] hover:text-[#28030F]"
                }`}
              >
                {t.marketing.monthlyLabel}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium transition cursor-pointer ${copyFont} ${
                  billingCycle === "annual"
                    ? "bg-white text-[#28030F] shadow-heidi-xs"
                    : "text-[#6F5A60] hover:text-[#28030F]"
                }`}
              >
                {t.marketing.annualLabel}
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {t.marketing.plans.map((plan) => {
              const featured = plan.code === "family";
              const price =
                billingCycle === "annual" ? plan.priceAnnual : plan.priceMonthly;
              return (
                <div
                  key={plan.code}
                  className={`flex flex-col justify-between rounded-2xl p-7 transition ${
                    featured
                      ? "border-2 border-[#28030F] bg-white shadow-heidi-sm"
                      : "border border-[#EAE3DC] bg-white"
                  }`}
                >
                  <div dir={isUr ? "rtl" : "ltr"} className={isUr ? "text-right" : "text-left"}>
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={
                          isUr
                            ? "urdu-display text-xl text-[#28030F]"
                            : "font-editorial text-2xl tracking-[-0.015em] text-[#28030F]"
                        }
                      >
                        {plan.name}
                      </h3>
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium ${copyFont} ${
                          featured
                            ? "bg-[#FBF582] text-[#28030F]"
                            : "bg-[#F6F2ED] text-[#6F5A60]"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    </div>

                    <p dir="ltr" className={`mt-5 flex items-baseline gap-1.5 ${isUr ? "justify-end" : ""}`}>
                      <span className="font-data text-4xl font-medium tracking-tight text-[#28030F]">
                        {price}
                      </span>
                      <span className={`text-sm text-[#6F5A60] ${copyFont}`}>
                        {t.marketing.perMonth}
                      </span>
                    </p>

                    <p className={`mt-2 text-sm text-[#6F5A60] ${copyFont}`}>
                      {plan.desc}
                    </p>

                    <ul className={`mt-6 space-y-2.5 text-sm ${copyFont}`}>
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#28030F]" />
                          <span className="text-[#28030F]">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/onboarding?plan=${plan.code}&cycle=${billingCycle}`}
                    className={`mt-8 flex h-[44px] w-full items-center justify-center rounded-xl text-sm font-medium transition ${copyFont} ${
                      featured
                        ? "bg-[#28030F] text-white hover:bg-[#3e0b1b]"
                        : "border border-[#DFD5CB] bg-[#F6F2ED] text-[#28030F] hover:bg-[#ECE5DC]"
                    }`}
                  >
                    {t.marketing.choosePlan}
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl border border-[#EAE3DC] bg-white px-5 py-2.5 text-xs font-medium text-[#28030F] hover:bg-[#F6F2ED] cursor-pointer ${copyFont}`}
            >
              <span>{t.marketing.compareToggle}</span>
              <ChevronDown
                className={`h-4 w-4 transition ${
                  showCompare ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>

          {showCompare && (
            <div className="overflow-x-auto rounded-2xl border border-[#EAE3DC] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#EAE3DC] bg-[#F6F2ED] text-xs font-medium uppercase text-[#6F5A60]">
                  <tr>
                    <th className={`p-4 ${copyFont}`}>
                      {isUr ? "سہولت" : lang === "roman" ? "Sahulat" : "Capability"}
                    </th>
                    <th className={`p-4 ${copyFont}`}>{t.marketing.plans[0].name}</th>
                    <th className={`p-4 text-[#28030F] ${copyFont}`}>
                      {t.marketing.plans[1].name}
                    </th>
                    <th className={`p-4 ${copyFont}`}>{t.marketing.plans[2].name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE3DC]">
                  {t.marketing.compareRows.map((row) => (
                    <tr key={row.feature}>
                      <td className={`p-4 font-medium text-[#28030F] ${copyFont}`}>
                        {row.feature}
                      </td>
                      <td className={`p-4 text-[#6F5A60] ${copyFont}`}>{row.free}</td>
                      <td className={`p-4 font-medium text-[#28030F] ${copyFont}`}>
                        {row.family}
                      </td>
                      <td className={`p-4 text-[#6F5A60] ${copyFont}`}>{row.clinic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* 7. CLEAN BORDERLESS TWO-COLUMN FAQ */}
      <section id="faq" className="px-5 py-16 sm:px-8">
        <div className="mx-auto grid max-w-[1140px] gap-10 lg:grid-cols-12 items-start">
          <div
            dir={isUr ? "rtl" : "ltr"}
            className={`lg:col-span-4 space-y-4 ${isUr ? "text-right" : "text-left"}`}
          >
            <p className={`text-xs font-semibold uppercase tracking-wider text-[#6F5A60] ${copyFont}`}>
              {isUr ? "عام سوالات" : "FAQ"}
            </p>
            <h2
              className={`text-[#28030F] ${
                isUr
                  ? "urdu-display text-3xl"
                  : "font-editorial text-3xl sm:text-[36px] leading-[1.15] tracking-[-0.02em]"
              }`}
            >
              {t.marketing.faqTitle}
            </h2>
            <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
              {isUr
                ? "والدین کے فون پر صحت ساتھی لگانے سے پہلے خاندانوں کے عام سوالات۔"
                : lang === "roman"
                  ? "Waldain ke phone par SehatSaathi lagane se pehle gharano ke aam sawalat."
                  : "Common questions from families before setting up SehatSaathi on their parent's phone."}
            </p>
            <Link
              href="/patient"
              dir="ltr"
              className={`inline-flex items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-white px-4 py-2 text-xs font-medium text-[#28030F] hover:bg-[#F6F2ED] ${copyFont}`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>
                {isUr
                  ? "والدین کوڈ آزمائیں"
                  : lang === "roman"
                    ? "Parent Pairing Gate Kholien"
                    : "Try Parent Pairing Gate"}
              </span>
            </Link>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#EAE3DC] border-y border-[#EAE3DC]">
            {t.marketing.faqs.map((item, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={item.q} className="py-5">
                  <button
                    type="button"
                    dir={isUr ? "rtl" : "ltr"}
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className={`flex w-full items-center justify-between gap-4 text-[15px] font-semibold text-[#28030F] cursor-pointer ${
                      isUr ? "text-right" : "text-left"
                    } ${copyFont}`}
                  >
                    <span>{item.q}</span>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                        open
                          ? "border-[#28030F] bg-[#28030F] text-white"
                          : "border-[#EAE3DC] bg-white text-[#6F5A60]"
                      }`}
                    >
                      {open ? (
                        <Minus className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>
                  {open && (
                    <p
                      dir={isUr ? "rtl" : "ltr"}
                      className={`mt-3 text-sm leading-relaxed text-[#6F5A60] ${
                        isUr ? "pl-10 text-right" : "pr-10 text-left"
                      } ${copyFont}`}
                    >
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. CLEAN AIRY CTA + LIGHT EDITORIAL FOOTER */}
      <section className="px-5 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-[1140px] rounded-3xl border border-[#EAE3DC] bg-[#F6F2ED] px-6 py-16 text-center sm:px-12">
          <div className="mx-auto max-w-2xl space-y-5">
            <h2
              className={`text-[#28030F] ${
                isUr
                  ? "urdu-display text-3xl sm:text-4xl"
                  : "font-editorial text-4xl leading-[1.08] tracking-[-0.025em] sm:text-[48px]"
              }`}
            >
              {t.marketing.finalCtaTitle}
            </h2>
            <p className={`mx-auto max-w-xl text-base leading-relaxed text-[#6F5A60] ${copyFont}`}>
              {t.marketing.finalCtaSubtitle}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/auth?mode=signup"
                className={`inline-flex h-[46px] items-center gap-2 rounded-xl bg-[#28030F] px-6 text-[14.5px] font-medium text-white transition hover:bg-[#3e0b1b] ${copyFont}`}
              >
                <span>{t.marketing.ctaStartTrial}</span>
              </Link>
              <Link
                href="/patient"
                className={`inline-flex h-[46px] items-center gap-2 rounded-xl bg-[#FBF582] px-6 text-[14.5px] font-medium text-[#28030F] transition hover:bg-[#FDF444] ${copyFont}`}
              >
                <KeyRound className="h-4 w-4" />
                <span>
                  {isUr
                    ? "والدین ایپ کھولیں"
                    : lang === "roman"
                      ? "Parent PWA Kholein"
                      : "Open Parent PWA"}
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#EAE3DC] bg-[#F6F2ED] px-5 pt-14 pb-12 sm:px-8">
        <div className="mx-auto max-w-[1140px] space-y-10">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <BotanicalMark size={18} />
                <span className="font-editorial text-2xl text-[#28030F]">
                  {t.brand.name}
                </span>
              </div>
              <p className={`text-xs leading-relaxed text-[#6F5A60] ${copyFont}`}>
                {t.brand.tagline}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className={`text-xs font-medium uppercase tracking-wider text-[#28030F] ${copyFont}`}>
                {isUr ? "سسٹم" : "System"}
              </p>
              <Link href="/#how-it-works" className={`block text-[#6F5A60] hover:text-[#28030F] ${copyFont}`}>
                {t.nav.howItWorks}
              </Link>
              <Link href="/#parent-pwa" className={`block text-[#6F5A60] hover:text-[#28030F] ${copyFont}`}>
                {isUr ? "والدین ایپ (PWA)" : "Parent App (PWA)"}
              </Link>
              <Link href="/#safety" className={`block text-[#6F5A60] hover:text-[#28030F] ${copyFont}`}>
                {t.nav.safety}
              </Link>
              <Link href="/#pricing" className={`block text-[#6F5A60] hover:text-[#28030F] ${copyFont}`}>
                {t.nav.pricing}
              </Link>
            </div>

            <div className="space-y-2.5">
              <p className={`text-xs font-medium uppercase tracking-wider text-[#28030F] ${copyFont}`}>
                {isUr ? "رسائی" : "Access"}
              </p>
              <Link href="/auth" className={`block text-[#6F5A60] hover:text-[#28030F] ${copyFont}`}>
                {t.nav.signIn}
              </Link>
              <Link href="/auth?mode=signup" className={`block text-[#6F5A60] hover:text-[#28030F] ${copyFont}`}>
                {t.nav.getStarted}
              </Link>
              <Link href="/patient" className={`block text-[#6F5A60] hover:text-[#28030F] ${copyFont}`}>
                {isUr ? "والدین کوڈ سے ایپ کھولیں" : "Parent Pairing Code"}
              </Link>
            </div>

            <div className="space-y-2.5">
              <p className={`text-xs font-medium uppercase tracking-wider text-[#28030F] ${copyFont}`}>
                {isUr ? "طبی تحفظ" : "Clinical Boundary"}
              </p>
              <p className={`text-xs leading-relaxed text-[#6F5A60] ${copyFont}`}>
                {t.brand.safetyBadge}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#EAE3DC] pt-7">
            <LanguageDropdown variant="frosted" />

            <p className={`text-xs text-[#6F5A60] ${copyFont}`}>
              {isUr
                ? "© 2026 صحت ساتھی · گھریلو نگہداشت نظام · ایمرجنسی: ریسکیو 1122"
                : "© 2026 SehatSaathi · Home chronic-care companion · Emergency fallback: Rescue 1122"}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
