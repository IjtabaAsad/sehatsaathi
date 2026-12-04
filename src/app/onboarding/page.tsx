"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  Pill,
  Plus,
  Printer,
  Smartphone,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { BotanicalMark } from "@/components/BotanicalMark";
import { LanguageDropdown } from "@/components/LanguageDropdown";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { displayFontClass } from "@/lib/i18n/textStyle";
import type { MedicationItem } from "@/lib/types";

interface CompletedState {
  patient: { id: string; name: string; pairing_code: string };
  subscription: { plan_name: string; price_pkr: number; billing_cycle: string };
  payment: {
    invoice_number: string;
    amount_pkr: number;
    payment_method: string;
    account_masked: string;
    paid_at: string;
  };
  pairing_url: string;
}

const CONDITION_PRESETS = [
  "Type 2 Diabetes",
  "Hypertension",
  "Cholesterol",
  "Heart Care",
  "Thyroid",
  "Arthritis",
] as const;

const SLOT_OPTIONS: {
  id: "subah" | "dopahar" | "raat";
  defaultTime: string;
}[] = [
  { id: "subah", defaultTime: "8:30 AM" },
  { id: "dopahar", defaultTime: "1:30 PM" },
  { id: "raat", defaultTime: "9:00 PM" },
];

function OnboardingContent() {
  const searchParams = useSearchParams();
  const { lang, t } = useLanguage();
  const isUr = lang === "ur";
  const copyFont = isUr ? "urdu-copy" : "";

  const planParam = searchParams.get("plan") as
    | "free"
    | "family"
    | "clinic"
    | null;
  const cycleParam = searchParams.get("cycle") as "monthly" | "annual" | null;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [caregiverId, setCaregiverId] = useState<string | undefined>(undefined);
  const [caregiverName, setCaregiverName] = useState("");
  const [caregiverPhone, setCaregiverPhone] = useState("");

  // Step 1: Parent Identity
  const [patientName, setPatientName] = useState("");
  const [age, setAge] = useState("64");

  // Step 2: Conditions & Alert Thresholds (voice stays in App / Settings)
  const [conditionsText, setConditionsText] = useState("");
  const [showCustomLimits, setShowCustomLimits] = useState(false);
  const [targetSys, setTargetSys] = useState("140");
  const [targetDia, setTargetDia] = useState("90");
  const [targetSugar, setTargetSugar] = useState("180");

  // Step 3: Medications
  const [medications, setMedications] = useState<MedicationItem[]>([
    {
      id: "med-init-1",
      name: "",
      dosage: "1 tablet",
      slot: "subah",
      time_label: "8:30 AM",
      purpose: "",
    },
  ]);
  const [scanningParchi, setScanningParchi] = useState(false);
  const [parchiNote, setParchiNote] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Step 4: Plan defaults quietly to free trial unless expanded/passed
  const [showPlanOptions, setShowPlanOptions] = useState(
    Boolean(planParam && planParam !== "free")
  );
  const [planCode, setPlanCode] = useState<"free" | "family" | "clinic">(
    planParam ?? "free"
  );
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    cycleParam ?? "monthly"
  );
  const [paymentMethod, setPaymentMethod] = useState<
    "jazzcash" | "easypaisa" | "card"
  >("jazzcash");
  const [accountMasked, setAccountMasked] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<CompletedState | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("sehatsaathi:caregiver");
      if (saved) {
        const parsed = JSON.parse(saved) as {
          id?: string;
          full_name?: string;
          phone?: string;
        };
        if (parsed.id) setCaregiverId(parsed.id);
        if (parsed.full_name) setCaregiverName(parsed.full_name);
        if (parsed.phone) setCaregiverPhone(parsed.phone);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  function toggleConditionChip(label: string) {
    const items = conditionsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = items.some((i) => i.toLowerCase() === label.toLowerCase());
    const next = exists
      ? items.filter((i) => i.toLowerCase() !== label.toLowerCase())
      : [...items, label];
    setConditionsText(next.join(", "));
  }

  function hasCondition(label: string) {
    return conditionsText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .includes(label.toLowerCase());
  }

  async function handleParchiUpload(file: File | undefined) {
    if (!file || scanningParchi) return;
    setScanningParchi(true);
    setError(null);
    setParchiNote(null);

    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch("/api/agents/prescription", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        medications?: MedicationItem[];
        notes?: string;
      };
      if (!res.ok || !data.ok || !data.medications) {
        throw new Error(data.error || "Could not read prescription photo");
      }
      setMedications(data.medications);
      setParchiNote(data.notes || "Prescription extracted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR failed");
    } finally {
      setScanningParchi(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function addEmptyMedication() {
    setMedications((prev) => [
      ...prev,
      {
        id: `med-${Date.now()}`,
        name: "",
        dosage: "1 tablet",
        slot: "raat",
        time_label: "9:00 PM",
        purpose: "",
      },
    ]);
  }

  function updateMed(idx: number, field: keyof MedicationItem, value: string) {
    setMedications((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m))
    );
  }

  function updateMedSlot(idx: number, slot: "subah" | "dopahar" | "raat") {
    const defaultTime =
      SLOT_OPTIONS.find((s) => s.id === slot)?.defaultTime ?? "8:30 AM";
    setMedications((prev) =>
      prev.map((m, i) =>
        i === idx ? { ...m, slot, time_label: defaultTime } : m
      )
    );
  }

  function removeMed(idx: number) {
    setMedications((prev) => prev.filter((_, i) => i !== idx));
  }

  function goToStep(targetStep: 1 | 2 | 3 | 4) {
    if (targetStep > 1 && !patientName.trim()) {
      setError(
        isUr
          ? "براہ کرم پہلے والد یا والدہ کا نام درج کریں۔"
          : lang === "roman"
            ? "Meharbani farma kar pehle walid/walida ka naam likhein."
            : "Please enter your parent's name first."
      );
      setStep(1);
      return;
    }
    setError(null);
    setStep(targetStep);
  }

  async function handleCompleteOnboarding() {
    if (!patientName.trim() || submitting) {
      setStep(1);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const cleanedMeds = medications.filter((m) => m.name.trim().length > 0);
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caregiverId,
          caregiverName: caregiverName.trim() || undefined,
          caregiverPhone: caregiverPhone.trim() || undefined,
          patientName: patientName.trim(),
          age: Number(age) || 64,
          conditions: conditionsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          targetSystolic: Number(targetSys) || 140,
          targetDiastolic: Number(targetDia) || 90,
          targetSugarMax: Number(targetSugar) || 180,
          preferredLang: "ur",
          voicePersona: "Kore",
          medications: cleanedMeds,
          planCode,
          billingCycle,
          paymentMethod: planCode === "free" ? "trial" : paymentMethod,
          accountMasked: accountMasked.trim() || undefined,
        }),
      });
      const data = (await res.json()) as CompletedState & {
        ok: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Onboarding failed");
      }
      setCompleted(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed completing setup");
    } finally {
      setSubmitting(false);
    }
  }

  const filledMeds = medications.filter((m) => m.name.trim());
  const selectedPlan =
    t.marketing.plans.find((p) => p.code === planCode) ?? t.marketing.plans[0];
  const displayPrice =
    billingCycle === "annual"
      ? selectedPlan.priceAnnual
      : selectedPlan.priceMonthly;

  if (completed) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const fullLink = `${origin}${completed.pairing_url}`;

    return (
      <div className="min-h-screen bg-[#FCFAF8] text-[#28030F]" dir="ltr">
        <header className="mx-auto flex h-16 max-w-[960px] items-center justify-between px-5 sm:px-8">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#28030F]"
          >
            <BotanicalMark size={16} />
            <span>SehatSaathi</span>
          </Link>
          <LanguageDropdown variant="icon" />
        </header>

        <div className="mx-auto max-w-[540px] px-5 py-8 sm:py-12">
          <div className="rounded-[24px] border border-[#EAE3DC] bg-white p-7 sm:p-8 shadow-heidi-sm space-y-6">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F6F2ED] text-[#28030F]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h1
                  className={
                    isUr
                      ? "urdu-display text-2xl text-[#28030F]"
                      : "font-editorial text-2xl sm:text-3xl text-[#28030F]"
                  }
                >
                  {t.onboarding.pairingReadyTitle}
                </h1>
                <p className={`text-sm text-[#6F5A60] mt-1 ${copyFont}`}>
                  {t.onboarding.pairingReadyDesc}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#EAE3DC] bg-[#F6F2ED]/70 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[#6F5A60]">
                  <Smartphone className="h-4 w-4" />
                  <span>
                    {isUr ? "والدین ایپ کوڈ" : "Parent App Pairing Code"}
                  </span>
                </span>
                <span className="font-data rounded-xl bg-[#28030F] px-3 py-1 text-sm font-medium text-[#FCFAF8]">
                  {completed.patient.pairing_code}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE3DC] bg-white p-3">
                <code className="font-data text-xs text-[#28030F] break-all">
                  {fullLink}
                </code>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(fullLink);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE3DC] bg-[#F6F2ED] px-3 py-1.5 text-xs font-medium text-[#28030F] hover:bg-[#EFE8E0] cursor-pointer"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Assalam-o-Alaikum, tap to install SehatSaathi on your phone: ${fullLink}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#28030F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3e0b1b]"
                  >
                    <span>WhatsApp</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>

            {completed.payment.amount_pkr > 0 && (
              <div className="print-sheet flex items-center justify-between rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-4 py-3 text-xs">
                <div>
                  <p className="font-data font-medium text-[#28030F]">
                    {completed.payment.invoice_number} · Rs.{" "}
                    {completed.payment.amount_pkr.toLocaleString()}
                  </p>
                  <p className="text-[#6F5A60]">
                    {completed.subscription.plan_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print inline-flex items-center gap-1 rounded-lg border border-[#EAE3DC] bg-white px-2.5 py-1 text-xs font-medium text-[#28030F] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Receipt</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Link
                href={`/dashboard?patientId=${completed.patient.id}`}
                className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#28030F] px-5 text-sm font-medium text-[#FCFAF8] transition hover:bg-[#3e0b1b] ${copyFont}`}
              >
                <span>{t.onboarding.openDashboard}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={completed.pairing_url}
                className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#EAE3DC] bg-white px-5 text-sm font-medium text-[#28030F] transition hover:bg-[#F6F2ED] ${copyFont}`}
              >
                {t.onboarding.openPatientApp}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCFAF8] text-[#28030F]" dir="ltr">
      {/* Minimal Wizard Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAE3DC] bg-[#FCFAF8]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[960px] items-center justify-between px-5 sm:px-8">
          <Link
            href={searchParams.get("from") === "dashboard" ? "/dashboard" : "/"}
            className="inline-flex items-center gap-2 rounded-xl px-2 py-1 text-xs font-medium text-[#6F5A60] transition hover:bg-[#F6F2ED] hover:text-[#28030F]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>
              {searchParams.get("from") === "dashboard" ? "Dashboard" : "Home"}
            </span>
          </Link>

          <span className="font-data text-xs font-medium text-[#6F5A60]">
            Step {step} of 4
          </span>

          <LanguageDropdown variant="icon" />
        </div>
        <div className="h-[2px] w-full bg-[#EFE8E0]">
          <div
            className="h-full bg-[#28030F] transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>
      </header>

      {/* Focused Single-Column Wizard Stage */}
      <main className="mx-auto max-w-[540px] px-4 py-8 sm:py-12 space-y-6">
        {/* Clean 4-Step Orientation Trail */}
        <nav aria-label="Setup steps" className="grid grid-cols-4 gap-2">
          {(
            [
              { num: 1 as const, label: isUr ? "پروفائل" : "Profile" },
              { num: 2 as const, label: isUr ? "صحت" : "Health" },
              { num: 3 as const, label: isUr ? "دوائیں" : "Medicines" },
              { num: 4 as const, label: isUr ? "جائزہ" : "Review" },
            ] as const
          ).map((item) => {
            const isActive = step === item.num;
            const isPast = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => goToStep(item.num)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 px-2 text-xs font-medium transition cursor-pointer ${copyFont} ${
                  isActive
                    ? "border-[#28030F] bg-white text-[#28030F] shadow-heidi-xs"
                    : isPast
                      ? "border-[#EAE3DC] bg-[#F6F2ED] text-[#28030F]"
                      : "border-transparent bg-transparent text-[#8A757B] hover:text-[#28030F]"
                }`}
              >
                <span className="font-data text-[10px]">
                  {isPast ? "✓" : `0${item.num}`}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {error && (
          <div
            className={`rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 ${copyFont}`}
          >
            {error}
          </div>
        )}

        {/* WIZARD STEP 1: Parent Identity */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="font-data text-[11px] font-medium uppercase tracking-wider text-[#8A757B]">
                01 · Parent Profile
              </p>
              <h1
                className={`text-[#28030F] ${
                  isUr
                    ? "urdu-display text-3xl"
                    : "font-editorial text-3xl leading-[1.15] tracking-[-0.02em]"
                }`}
              >
                {isUr ? "آپ کس کی نگہداشت شروع کر رہے ہیں؟" : "Who are we caring for?"}
              </h1>
              <p className={`text-sm text-[#6F5A60] ${copyFont}`}>
                {isUr
                  ? "بس والد یا والدہ کا نام اور عمر لکھیں، باقی سب قدم بہ قدم ہو جائے گا۔"
                  : "Enter your parent's name and age to personalize Urdu voice check-ins."}
              </p>
            </div>

            <div className="rounded-[24px] border border-[#EAE3DC] bg-white p-6 sm:p-7 shadow-heidi-xs space-y-5">
              <div>
                <label className={`block text-xs font-medium text-[#6F5A60] ${copyFont}`}>
                  {t.onboarding.patientNameLabel}
                </label>
                <input
                  type="text"
                  autoFocus
                  value={patientName}
                  onChange={(e) => {
                    setPatientName(e.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") goToStep(2);
                  }}
                  placeholder="e.g. Tariq Mehmood"
                  className="mt-1.5 h-12 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-4 text-base text-[#28030F] placeholder:text-[#9E8B90] focus:border-[#28030F] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className={`block text-xs font-medium text-[#6F5A60] ${copyFont}`}>
                  {t.onboarding.patientAgeLabel}
                </label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="font-data mt-1.5 h-11 w-32 rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-4 text-sm text-[#28030F] focus:border-[#28030F] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => goToStep(2)}
                className={`mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#28030F] px-6 text-sm font-medium text-[#FCFAF8] transition hover:bg-[#3e0b1b] cursor-pointer ${copyFont}`}
              >
                <span>{t.onboarding.nextStep}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* WIZARD STEP 2: Health Conditions & Safe Limits */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="font-data text-[11px] font-medium uppercase tracking-wider text-[#8A757B]">
                02 · Health Profile
              </p>
              <h1
                className={`text-[#28030F] ${
                  isUr
                    ? "urdu-display text-3xl"
                    : "font-editorial text-3xl leading-[1.15] tracking-[-0.02em]"
                }`}
              >
                {isUr
                  ? "صحت کی کیفیات منتخب کریں"
                  : `Health focus for ${patientName.trim().replace(/\b\w/g, (c) => c.toUpperCase())}`}
              </h1>
              <p className={`text-sm text-[#6F5A60] ${copyFont}`}>
                {isUr
                  ? "متعلقہ بیماریاں منتخب کریں۔ محفوظ بی پی اور شوگر حدود خودکار سیٹ رہیں گی۔"
                  : "Select conditions we should watch for. Safe vital alert thresholds are pre-configured automatically."}
              </p>
            </div>

            <div className="rounded-[24px] border border-[#EAE3DC] bg-white p-6 sm:p-7 shadow-heidi-xs space-y-6">
              {/* Structured Condition Check Cards */}
              <div className="space-y-3">
                <label className={`block text-xs font-semibold text-[#28030F] ${copyFont}`}>
                  {isUr ? "صحت کی کیفیات" : "Primary Health Conditions"}
                </label>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {CONDITION_PRESETS.map((cond) => {
                    const active = hasCondition(cond);
                    return (
                      <button
                        key={cond}
                        type="button"
                        onClick={() => toggleConditionChip(cond)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left text-xs font-medium transition cursor-pointer ${
                          active
                            ? "border-[#28030F] bg-[#28030F] text-white"
                            : "border-[#EAE3DC] bg-[#FCFAF8] text-[#28030F] hover:border-[#D5CCC3] hover:bg-white"
                        }`}
                      >
                        <span className="truncate">{cond}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={conditionsText}
                  onChange={(e) => setConditionsText(e.target.value)}
                  placeholder="Optional: add custom conditions (e.g. Asthma)"
                  className="h-10 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3.5 text-xs text-[#28030F] placeholder:text-[#9E8B90] focus:border-[#28030F] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Clean Alert Thresholds Bar */}
              <div className="rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowCustomLimits((v) => !v)}
                  className="flex w-full items-center justify-between text-left text-xs cursor-pointer"
                >
                  <div>
                    <p className="font-semibold text-[#28030F]">
                      Safe Vital Alert Thresholds
                    </p>
                    <p className="font-data mt-0.5 text-[11px] text-[#6F5A60]">
                      BP ≤ {targetSys}/{targetDia} mmHg · Sugar ≤ {targetSugar} mg/dL
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#EAE3DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#28030F]">
                    <span>Customize</span>
                    <ChevronDown
                      className={`h-3 w-3 transition ${
                        showCustomLimits ? "rotate-180" : ""
                      }`}
                    />
                  </span>
                </button>

                {showCustomLimits && (
                  <div className="grid grid-cols-3 gap-2.5 border-t border-[#EAE3DC] pt-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#6F5A60]">
                        Max Systolic
                      </label>
                      <input
                        type="number"
                        value={targetSys}
                        onChange={(e) => setTargetSys(e.target.value)}
                        className="font-data mt-1 h-9 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs text-[#28030F]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6F5A60]">
                        Max Diastolic
                      </label>
                      <input
                        type="number"
                        value={targetDia}
                        onChange={(e) => setTargetDia(e.target.value)}
                        className="font-data mt-1 h-9 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs text-[#28030F]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6F5A60]">
                        Max Sugar
                      </label>
                      <input
                        type="number"
                        value={targetSugar}
                        onChange={(e) => setTargetSugar(e.target.value)}
                        className="font-data mt-1 h-9 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs text-[#28030F]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className={`h-11 rounded-xl border border-[#EAE3DC] bg-white px-5 text-sm font-medium text-[#6F5A60] hover:text-[#28030F] cursor-pointer ${copyFont}`}
                >
                  {t.onboarding.prevStep}
                </button>
                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#28030F] px-6 text-sm font-medium text-[#FCFAF8] hover:bg-[#3e0b1b] cursor-pointer ${copyFont}`}
                >
                  <span>{t.onboarding.nextStep}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* WIZARD STEP 3: Daily Medications */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="font-data text-[11px] font-medium uppercase tracking-wider text-[#8A757B]">
                03 · Daily Schedule (Optional)
              </p>
              <h1
                className={`text-[#28030F] ${
                  isUr
                    ? "urdu-display text-3xl"
                    : "font-editorial text-3xl leading-[1.15] tracking-[-0.02em]"
                }`}
              >
                {isUr ? "روزانہ کی دوائیں شامل کریں" : "Add daily medicines"}
              </h1>
              <p className={`text-sm text-[#6F5A60] ${copyFont}`}>
                {isUr
                  ? "ڈاکٹر کی پرچی کی تصویر لگائیں یا دوائیں خود لکھیں — آپ یہ بعد میں بھی کر سکتے ہیں۔"
                  : "Upload a prescription photo for instant autofill, or add medicines manually."}
              </p>
            </div>

            <div className="rounded-[24px] border border-[#EAE3DC] bg-white p-6 sm:p-7 shadow-heidi-xs space-y-5">
              {/* Parchi OCR Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleParchiUpload(file);
                }}
                className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
                  isDraggingFile
                    ? "border-[#28030F] bg-[#F6F2ED]"
                    : "border-[#DFD5CC] bg-[#FCFAF8]"
                }`}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleParchiUpload(e.target.files?.[0])}
                />
                <div className="flex flex-col items-center gap-2">
                  <UploadCloud className="h-5 w-5 text-[#6F5A60]" />
                  <p className={`text-xs font-medium text-[#28030F] ${copyFont}`}>
                    {t.onboarding.scanParchiTitle}
                  </p>
                  <button
                    type="button"
                    disabled={scanningParchi}
                    onClick={() => fileRef.current?.click()}
                    className={`mt-1 inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#28030F] px-4 text-xs font-medium text-white hover:bg-[#3e0b1b] disabled:opacity-50 cursor-pointer ${copyFont}`}
                  >
                    {scanningParchi ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {scanningParchi
                        ? t.onboarding.scanningParchi
                        : t.onboarding.scanParchiBtn}
                    </span>
                  </button>
                  {parchiNote && (
                    <p className="mt-1 text-xs font-medium text-[#28030F]">
                      {parchiNote}
                    </p>
                  )}
                </div>
              </div>

              {/* Clean Medicine Rows */}
              <div className="space-y-3">
                {medications.map((med, idx) => (
                  <div
                    key={med.id}
                    className="rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6F5A60]">
                        <Pill className="h-3.5 w-3.5" />
                        <span>Medicine #{idx + 1}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeMed(idx)}
                        className="rounded-lg p-1 text-[#9E8B90] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-6">
                        <input
                          type="text"
                          placeholder="Medicine name (e.g. Glucophage)"
                          value={med.name}
                          onChange={(e) =>
                            updateMed(idx, "name", e.target.value)
                          }
                          className="h-9 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs font-medium text-[#28030F] focus:border-[#28030F] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          placeholder="500mg"
                          value={med.dosage}
                          onChange={(e) =>
                            updateMed(idx, "dosage", e.target.value)
                          }
                          className="h-9 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs text-[#28030F] focus:border-[#28030F] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={med.time_label}
                          onChange={(e) =>
                            updateMed(idx, "time_label", e.target.value)
                          }
                          className="font-data h-9 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs text-[#28030F] focus:border-[#28030F] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {SLOT_OPTIONS.map((slotOpt) => {
                        const active = med.slot === slotOpt.id;
                        const label =
                          slotOpt.id === "subah"
                            ? t.patient.slotSubah
                            : slotOpt.id === "dopahar"
                              ? t.patient.slotDopahar
                              : t.patient.slotRaat;
                        return (
                          <button
                            key={slotOpt.id}
                            type="button"
                            onClick={() => updateMedSlot(idx, slotOpt.id)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${copyFont} ${
                              active
                                ? "border-[#28030F] bg-[#28030F] text-white"
                                : "border-[#EAE3DC] bg-white text-[#6F5A60] hover:text-[#28030F]"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addEmptyMedication}
                  className={`inline-flex items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] px-3.5 py-2 text-xs font-medium text-[#28030F] hover:bg-[#EFE8E0] cursor-pointer ${copyFont}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isUr ? "مزید دوائی شامل کریں" : "Add Medicine"}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className={`h-11 rounded-xl border border-[#EAE3DC] bg-white px-5 text-sm font-medium text-[#6F5A60] hover:text-[#28030F] cursor-pointer ${copyFont}`}
                >
                  {t.onboarding.prevStep}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToStep(4)}
                    className="px-3 py-2 text-xs font-medium text-[#6F5A60] hover:text-[#28030F] cursor-pointer"
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(4)}
                    className={`inline-flex h-11 items-center gap-2 rounded-xl bg-[#28030F] px-6 text-sm font-medium text-[#FCFAF8] hover:bg-[#3e0b1b] cursor-pointer ${copyFont}`}
                  >
                    <span>{t.onboarding.nextStep}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WIZARD STEP 4: Review & Instant Activation */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="font-data text-[11px] font-medium uppercase tracking-wider text-[#8A757B]">
                04 · Review &amp; Pair
              </p>
              <h1
                className={`text-[#28030F] ${
                  isUr
                    ? "urdu-display text-3xl"
                    : "font-editorial text-3xl leading-[1.15] tracking-[-0.02em]"
                }`}
              >
                {isUr
                  ? "تفصیلات چیک کریں اور کوڈ حاصل کریں"
                  : `Ready to pair ${patientName}'s phone`}
              </h1>
              <p className={`text-sm text-[#6F5A60] ${copyFont}`}>
                {isUr
                  ? "والدین کے فون پر ایپ لگانے کے لیے خاندانی کوڈ ابھی تیار ہو جائے گا۔"
                  : "Starts immediately on Free Care Trial — no card required."}
              </p>
            </div>

            <div className="rounded-[24px] border border-[#EAE3DC] bg-white p-6 sm:p-7 shadow-heidi-xs space-y-5">
              {/* Clean Summary Ledger */}
              <div className="divide-y divide-[#EAE3DC] text-xs">
                <div className="flex items-center justify-between py-3 first:pt-0">
                  <div>
                    <p className="text-[#6F5A60]">Parent</p>
                    <p
                      className={`mt-0.5 text-sm font-medium text-[#28030F] ${displayFontClass(
                        patientName,
                        false
                      )}`}
                    >
                      {patientName}, {age} yrs
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="font-medium text-[#6F5A60] underline hover:text-[#28030F] cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-[#6F5A60]">Health Focus &amp; Limits</p>
                    <p className="mt-0.5 font-medium text-[#28030F]">
                      {conditionsText || "General Care"} · BP ≤ {targetSys}/{targetDia} · Sugar ≤ {targetSugar}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="font-medium text-[#6F5A60] underline hover:text-[#28030F] cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-[#6F5A60]">Daily Medicines</p>
                    <p className="mt-0.5 font-medium text-[#28030F]">
                      {filledMeds.length > 0
                        ? `${filledMeds.length} medicines scheduled`
                        : "None added yet (can add later)"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="font-medium text-[#6F5A60] underline hover:text-[#28030F] cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>

              {/* Quiet Collapsible Plan Upgrade Toggle */}
              <div className="border-t border-[#EAE3DC] pt-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowPlanOptions((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-medium text-[#6F5A60] hover:text-[#28030F] cursor-pointer"
                >
                  <span>
                    Plan: {selectedPlan.name} ({displayPrice})
                  </span>
                  <span className="inline-flex items-center gap-1 underline">
                    <span>Change plan</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition ${
                        showPlanOptions ? "rotate-180" : ""
                      }`}
                    />
                  </span>
                </button>

                {showPlanOptions && (
                  <div className="space-y-3 rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] p-4">
                    <div className="grid grid-cols-3 gap-2">
                      {t.marketing.plans.map((p) => (
                        <button
                          key={p.code}
                          type="button"
                          onClick={() => setPlanCode(p.code)}
                          className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                            planCode === p.code
                              ? "border-2 border-[#28030F] bg-white"
                              : "border-[#EAE3DC] bg-white/70"
                          }`}
                        >
                          <p className="text-[11px] font-semibold text-[#28030F]">
                            {p.name}
                          </p>
                          <p className="font-data text-xs text-[#6F5A60]">
                            {billingCycle === "annual"
                              ? p.priceAnnual
                              : p.priceMonthly}
                          </p>
                        </button>
                      ))}
                    </div>

                    {planCode !== "free" && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-3 gap-1.5">
                          {(["jazzcash", "easypaisa", "card"] as const).map(
                            (m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setPaymentMethod(m)}
                                className={`rounded-lg border py-1.5 text-[11px] font-medium uppercase cursor-pointer ${
                                  paymentMethod === m
                                    ? "border-[#28030F] bg-[#28030F] text-white"
                                    : "border-[#EAE3DC] bg-white text-[#6F5A60]"
                                }`}
                              >
                                {m}
                              </button>
                            )
                          )}
                        </div>
                        <input
                          type="text"
                          value={accountMasked}
                          onChange={(e) => setAccountMasked(e.target.value)}
                          placeholder={
                            paymentMethod === "card"
                              ? "4242 **** **** 4242"
                              : "0300-1234567"
                          }
                          className="font-data h-9 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs text-[#28030F]"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setBillingCycle("monthly")}
                        className={`rounded px-2 py-0.5 cursor-pointer ${
                          billingCycle === "monthly"
                            ? "bg-[#28030F] text-white"
                            : "text-[#6F5A60]"
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillingCycle("annual")}
                        className={`rounded px-2 py-0.5 cursor-pointer ${
                          billingCycle === "annual"
                            ? "bg-[#28030F] text-white"
                            : "text-[#6F5A60]"
                        }`}
                      >
                        Annual
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className={`h-11 rounded-xl border border-[#EAE3DC] bg-white px-5 text-sm font-medium text-[#6F5A60] hover:text-[#28030F] cursor-pointer ${copyFont}`}
                >
                  {t.onboarding.prevStep}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCompleteOnboarding()}
                  className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#28030F] px-6 text-sm font-medium text-[#FCFAF8] hover:bg-[#3e0b1b] disabled:opacity-60 cursor-pointer ${copyFont}`}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {isUr
                      ? "مکمل کریں اور کوڈ حاصل کریں"
                      : "Create Parent App Link"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-20 text-center text-sm text-[#6F5A60]">
          Loading setup...
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
