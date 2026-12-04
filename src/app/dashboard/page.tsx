"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Activity,
  AlertOctagon,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Copy,
  Droplets,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  PhoneCall,
  Pill,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BotanicalMark } from "@/components/BotanicalMark";
import { CommandPalette } from "@/components/CommandPalette";
import { LanguageDropdown } from "@/components/LanguageDropdown";
import type { ClinicalStats } from "@/lib/clinical";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { displayFontClass, hasArabicScript } from "@/lib/i18n/textStyle";
import type {
  AlertRecord,
  Caregiver,
  CheckinLog,
  MedicationItem,
  MedicationLog,
  Patient,
  PaymentRecord,
  RiskLevel,
  SubscriptionRecord,
  VitalsLog,
} from "@/lib/types";

interface DashboardPayload {
  ok: boolean;
  needs_onboarding?: boolean;
  error?: string;
  caregiver: Caregiver | null;
  patient: Patient | null;
  patients: Patient[];
  subscription: SubscriptionRecord | null;
  payments: PaymentRecord[];
  today_med_logs: MedicationLog[];
  current_risk: RiskLevel;
  is_emergency: boolean;
  latest_triage_reason: string;
  latest_triage_reason_ur: string | null;
  latest_triage_reason_roman: string | null;
  latest_whatsapp_preview: string | null;
  latest_doctor_brief_md: string | null;
  stats: ClinicalStats | null;
  vitals: VitalsLog[];
  checkins: CheckinLog[];
  alerts: AlertRecord[];
  active_alerts: AlertRecord[];
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-PK", { month: "short", day: "numeric" });
}

function formatTimeLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-PK", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPatientId = searchParams.get("patientId") ?? undefined;
  const { lang, setLang, t } = useLanguage();

  const isUr = lang === "ur";
  const copyFont = isUr ? "urdu-copy" : "";

  const [section, setSection] = useState<"overview" | "meds" | "settings">(
    "overview"
  );
  const [chartTab, setChartTab] = useState<"bp" | "sugar">("bp");
  const [medSlotFilter, setMedSlotFilter] = useState<
    "all" | "subah" | "dopahar" | "raat"
  >("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [patientMenuOpen, setPatientMenuOpen] = useState(false);
  const patientMenuRef = useRef<HTMLDivElement | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<
    string | undefined
  >(initialPatientId);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [togglingMedId, setTogglingMedId] = useState<string | null>(null);
  const [timeWindow, setTimeWindow] = useState<7 | 14>(14);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deletingPatient, setDeletingPatient] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [targetSys, setTargetSys] = useState("140");
  const [targetDia, setTargetDia] = useState("90");
  const [targetSugar, setTargetSugar] = useState("180");
  const [savingLimits, setSavingLimits] = useState(false);
  const [logVitalOpen, setLogVitalOpen] = useState(false);
  const [logVitalType, setLogVitalType] = useState<"bp" | "sugar">("bp");
  const [logSys, setLogSys] = useState("");
  const [logDia, setLogDia] = useState("");
  const [logSugar, setLogSugar] = useState("");
  const [savingVital, setSavingVital] = useState(false);

  const [addMedOpen, setAddMedOpen] = useState(false);
  const [draftMeds, setDraftMeds] = useState<MedicationItem[]>([
    {
      id: "draft-1",
      name: "",
      dosage: "1 tablet",
      slot: "subah",
      time_label: "8:30 AM",
      purpose: "",
    },
  ]);
  const [scanningModalParchi, setScanningModalParchi] = useState(false);
  const [savingMeds, setSavingMeds] = useState(false);
  const modalParchiRef = useRef<HTMLInputElement | null>(null);
  const [savingVoice, setSavingVoice] = useState(false);

  const [billingPlan, setBillingPlan] = useState<"free" | "family" | "clinic">(
    "family"
  );
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly"
  );
  const [billingMethod, setBillingMethod] = useState<
    "jazzcash" | "easypaisa" | "card"
  >("jazzcash");
  const [billingAccount, setBillingAccount] = useState("");
  const [upgradingPlan, setUpgradingPlan] = useState(false);
  const syncedPlanRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const fetchDashboard = useCallback(
    async (_silent = false, overrideId?: string) => {
      const targetId = overrideId ?? selectedPatientId;
      try {
        const qs = targetId
          ? `?patientId=${encodeURIComponent(targetId)}`
          : "";
        const res = await fetch(`/api/dashboard${qs}`, { cache: "no-store" });
        const payload = (await res.json()) as DashboardPayload;
        if (!res.ok || !payload.ok) {
          throw new Error(payload.error || "Failed to load caregiver portal");
        }
        setData(payload);
        if (payload.patient) {
          setTargetSys(String(payload.patient.target_systolic ?? 140));
          setTargetDia(String(payload.patient.target_diastolic ?? 90));
          setTargetSugar(String(payload.patient.target_sugar_max ?? 180));
        }
        if (!syncedPlanRef.current && payload.subscription) {
          syncedPlanRef.current = true;
          const pc = payload.subscription.plan_code;
          if (pc === "free" || pc === "family" || pc === "clinic") {
            setBillingPlan(pc);
          }
          const bc = payload.subscription.billing_cycle;
          if (bc === "monthly" || bc === "annual") {
            setBillingCycle(bc);
          }
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Dashboard load error");
      } finally {
        setLoading(false);
      }
    },
    [selectedPatientId]
  );

  async function handleDeletePatient() {
    if (!deleteTarget) return;
    setDeletingPatient(true);
    try {
      const res = await fetch(`/api/patients/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "Could not delete parent");
      }
      const deletedId = deleteTarget.id;
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      if (selectedPatientId === deletedId) {
        setSelectedPatientId("");
      }
      showToast(`${deletedName} removed`);
      await fetchDashboard(false, selectedPatientId === deletedId ? "" : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete parent failed");
    } finally {
      setDeletingPatient(false);
    }
  }

  async function handleCaregiverLogVital(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.patient || savingVital) return;
    setSavingVital(true);
    try {
      const payload =
        logVitalType === "bp"
          ? {
              patientId: data.patient.id,
              type: "bp" as const,
              systolic: logSys,
              diastolic: logDia,
              source: "caregiver" as const,
            }
          : {
              patientId: data.patient.id,
              type: "sugar" as const,
              sugar_mg_dl: logSugar,
              source: "caregiver" as const,
            };
      const res = await fetch("/api/vitals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Failed saving reading");
      }
      setLogVitalOpen(false);
      setLogSys("");
      setLogDia("");
      setLogSugar("");
      showToast(logVitalType === "bp" ? "BP reading logged" : "Blood sugar logged");
      await fetchDashboard(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed saving reading");
    } finally {
      setSavingVital(false);
    }
  }

  useEffect(() => {
    void fetchDashboard(false);
    const interval = setInterval(() => {
      void fetchDashboard(true);
    }, 6000);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setPatientMenuOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        patientMenuRef.current &&
        !patientMenuRef.current.contains(e.target as Node)
      ) {
        setPatientMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);

    return () => {
      clearInterval(interval);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [fetchDashboard]);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    localStorage.removeItem("sehatsaathi:caregiver");
    window.location.assign("/auth");
  }

  async function handleAcknowledge(alertId: string) {
    if (!data?.patient?.id || resolvingId) return;
    setResolvingId(alertId);
    try {
      const res = await fetch("/api/alerts/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertId, patientId: data.patient.id }),
      });
      if (res.ok) {
        await fetchDashboard(false);
        showToast(
          isUr
            ? "اطلاع مکمل قرار دی گئی"
            : lang === "roman"
              ? "Alert resolve ho gaya"
              : "Alert marked resolved"
        );
      }
    } finally {
      setResolvingId(null);
    }
  }

  async function handleToggleMedFromDashboard(
    medId: string,
    medName: string,
    slot: "subah" | "dopahar" | "raat",
    currentlyTaken: boolean
  ) {
    if (!data?.patient?.id || togglingMedId) return;
    setTogglingMedId(medId);
    try {
      await fetch("/api/meds/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: data.patient.id,
          medId,
          medName,
          slot,
          taken: !currentlyTaken,
        }),
      });
      await fetchDashboard(false);
      showToast(
        !currentlyTaken
          ? isUr
            ? "دوائی لی گئی درج ہو گئی"
            : "Marked taken"
          : isUr
            ? "دوائی زیر التواء کر دی گئی"
            : "Marked pending"
      );
    } finally {
      setTogglingMedId(null);
    }
  }

  async function handleSaveLimits() {
    if (!data?.patient?.id || savingLimits) return;
    setSavingLimits(true);
    try {
      const res = await fetch(`/api/patients/${data.patient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_systolic: Number(targetSys),
          target_diastolic: Number(targetDia),
          target_sugar_max: Number(targetSugar),
        }),
      });
      if (res.ok) {
        setLimitsOpen(false);
        await fetchDashboard(false);
        showToast(
          isUr
            ? "محفوظ حدود اپ ڈیٹ ہو گئیں"
            : lang === "roman"
              ? "Safe targets update ho gaye"
              : "Safe targets updated"
        );
      }
    } finally {
      setSavingLimits(false);
    }
  }

  async function handleVoiceChange(persona: "Kore" | "Charon") {
    if (!data?.patient?.id || savingVoice) return;
    setSavingVoice(true);
    try {
      const res = await fetch(`/api/patients/${data.patient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice_persona: persona }),
      });
      if (res.ok) {
        await fetchDashboard(false);
        showToast(isUr ? "آواز تبدیل ہو گئی" : `Voice set to ${persona}`);
      }
    } finally {
      setSavingVoice(false);
    }
  }

  function openAddMedModal() {
    setDraftMeds([
      {
        id: `med-${Date.now()}`,
        name: "",
        dosage: "1 tablet",
        slot: "subah",
        time_label: "8:30 AM",
        purpose: "",
      },
    ]);
    setAddMedOpen(true);
  }

  async function handleScanModalParchi(file: File | undefined) {
    if (!file || scanningModalParchi) return;
    setScanningModalParchi(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch("/api/agents/prescription", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        ok: boolean;
        medications?: MedicationItem[];
      };
      if (res.ok && json.ok && json.medications && json.medications.length > 0) {
        setDraftMeds(json.medications);
      }
    } finally {
      setScanningModalParchi(false);
      if (modalParchiRef.current) modalParchiRef.current.value = "";
    }
  }

  async function handleSaveNewPrescriptions() {
    if (!data?.patient?.id || savingMeds) return;
    const valid = draftMeds.filter((m) => m.name.trim().length > 0);
    if (valid.length === 0) return;

    setSavingMeds(true);
    try {
      const nextMeds = [...(data.patient.medications_json ?? []), ...valid];
      const res = await fetch(`/api/patients/${data.patient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medications_json: nextMeds }),
      });
      if (res.ok) {
        setAddMedOpen(false);
        await fetchDashboard(false);
        showToast(
          isUr
            ? "نئی دوائیاں شامل ہو گئیں"
            : `${valid.length} medicine${valid.length > 1 ? "s" : ""} added`
        );
      }
    } finally {
      setSavingMeds(false);
    }
  }

  async function handleSwitchPlan() {
    if (upgradingPlan) return;
    setUpgradingPlan(true);
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caregiverId: data?.caregiver?.id || data?.patient?.caregiver_id,
          planCode: billingPlan,
          billingCycle,
          paymentMethod: billingPlan === "free" ? "trial" : billingMethod,
          accountMasked: billingAccount.trim() || undefined,
        }),
      });
      if (res.ok) {
        await fetchDashboard(false);
        showToast(isUr ? "پلان اپ ڈیٹ ہو گیا" : "Plan & receipt updated");
      }
    } finally {
      setUpgradingPlan(false);
    }
  }

  const cutoffIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - timeWindow);
    return d.toISOString();
  }, [timeWindow]);

  const bpChartData = useMemo(() => {
    if (!data?.vitals) return [];
    return data.vitals
      .filter(
        (v) =>
          v.type === "bp" &&
          v.systolic != null &&
          v.diastolic != null &&
          v.created_at >= cutoffIso
      )
      .map((v) => ({
        date: formatDateLabel(v.created_at),
        systolic: v.systolic,
        diastolic: v.diastolic,
      }));
  }, [data?.vitals, cutoffIso]);

  const sugarChartData = useMemo(() => {
    if (!data?.vitals) return [];
    return data.vitals
      .filter(
        (v) =>
          v.type === "sugar" &&
          v.sugar_mg_dl != null &&
          v.created_at >= cutoffIso
      )
      .map((v) => ({
        date: formatDateLabel(v.created_at),
        sugar: v.sugar_mg_dl,
      }));
  }, [data?.vitals, cutoffIso]);

  const photoLogs = useMemo(() => {
    if (!data?.vitals) return [];
    return data.vitals.filter((v) => Boolean(v.image_url)).slice(-3).reverse();
  }, [data?.vitals]);

  const recentCheckins = useMemo(() => {
    if (!data?.checkins) return [];
    return [...data.checkins].reverse().slice(0, 8);
  }, [data?.checkins]);

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F4F1] text-sm text-[#6F5A60]">
        Loading Family Care Workspace...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F4F1] p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-rose-800 shadow-heidi-sm">
          <p className="font-medium">Could not load family portal</p>
          <p className="mt-1 text-xs text-[#6F5A60]">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  if (!data.patient) {
    const cgName = data.caregiver?.full_name || "Caregiver";
    return (
      <div
        className="min-h-screen w-full overflow-x-hidden bg-[#F6F4F1] text-[#28030F] flex flex-col lg:flex-row"
        dir="ltr"
      >
        <aside className="no-print w-full lg:w-[220px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#EAE3DC] bg-white flex flex-col justify-between p-4 lg:sticky lg:top-0 lg:h-screen">
          <div className="space-y-6">
            <div className="flex items-center justify-between px-2 pt-1">
              <div className="flex items-center gap-2">
                <BotanicalMark size={15} />
                <span className="font-editorial text-lg tracking-tight text-[#28030F]">
                  {t.brand.name}
                </span>
              </div>
              <div className="lg:hidden">
                <LanguageDropdown variant="icon" />
              </div>
            </div>

            <div className="space-y-1">
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#9E8B90]">
                Workspace
              </p>
              <div className="flex w-full items-center gap-2.5 rounded-xl bg-[#28030F] px-3 py-2 text-xs font-medium text-[#FCFAF8]">
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                <span>{isUr ? "جائزہ" : "Overview"}</span>
              </div>
              <Link
                href="/onboarding?from=dashboard"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#6F5A60] transition hover:bg-[#F6F2ED] hover:text-[#28030F]"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>{t.dashboard.addPatient}</span>
              </Link>
            </div>
          </div>

          <div className="mt-4 border-t border-[#EAE3DC] pt-3">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#6F5A60] transition hover:bg-[#F6F2ED] hover:text-[#28030F] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{isUr ? "سائن آؤٹ" : "Sign Out"}</span>
            </button>
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between gap-3 border-b border-[#EAE3DC] bg-white/95 px-4 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#28030F] text-xs font-semibold text-[#FCFAF8]">
                {cgName.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="text-sm font-semibold text-[#28030F]">{cgName}</p>
                <p className="text-[10px] text-[#6F5A60]">Family Care Workspace</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden lg:block">
                <LanguageDropdown variant="icon" />
              </div>
              <Link
                href="/onboarding?from=dashboard"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#28030F] px-3.5 text-xs font-medium text-[#FCFAF8] transition hover:bg-[#3e0b1b]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.dashboard.addPatient}</span>
              </Link>
            </div>
          </header>

          <main className="flex flex-1 items-center justify-center p-6">
            <div className="w-full max-w-lg rounded-[24px] border border-[#EAE3DC] bg-white p-8 text-center shadow-heidi-sm space-y-5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F6F2ED] text-[#28030F]">
                <BotanicalMark size={20} />
              </div>
              <div className="space-y-2">
                <h1
                  className={`text-2xl text-[#28030F] ${
                    isUr ? "urdu-display" : "font-editorial sm:text-3xl"
                  }`}
                >
                  {isUr
                    ? `خوش آمدید، ${cgName}`
                    : lang === "roman"
                      ? `Khush amdeed, ${cgName}`
                      : `Welcome, ${cgName}`}
                </h1>
                <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
                  {isUr
                    ? "اپنے والد یا والدہ کو شامل کریں تاکہ آپ ان کا بی پی، شوگر، دوائیں اور اردو چیک ان لائیو دیکھ سکیں۔"
                    : lang === "roman"
                      ? "Apne walid ya walida ko add karein taake aap unka BP, sugar, dawaiyan aur Urdu voice check-ins live dekh sakein."
                      : "Add your first parent to generate their pairing code, scan prescriptions, and track Urdu voice & vitals check-ins."}
                </p>
              </div>

              <div className="pt-1">
                <Link
                  href="/onboarding?from=dashboard"
                  className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#28030F] px-6 text-sm font-medium text-[#FCFAF8] transition hover:bg-[#3e0b1b] ${copyFont}`}
                >
                  <Plus className="h-4 w-4" />
                  <span>{t.dashboard.addPatient}</span>
                </Link>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const patient = data.patient;
  const stats = data.stats ?? {
    daysWindow: 14,
    bpCount: 0,
    sugarCount: 0,
    avgSystolic: null,
    avgDiastolic: null,
    peakSystolic: null,
    peakDiastolic: null,
    latestBp: null,
    avgSugar: null,
    peakSugar: null,
    latestSugar: null,
    checkinCount: 0,
    medsTakenCount: 0,
    adherencePct: 100,
    missedMedsCount: 0,
    todayMedsTaken: 0,
    todayMedsTotal: 0,
    reportedSymptoms: [],
    latestCheckin: null,
  };

  const risk = data.current_risk;
  const localizedReason =
    lang === "ur"
      ? data.latest_triage_reason_ur || data.latest_triage_reason
      : lang === "roman"
        ? data.latest_triage_reason_roman || data.latest_triage_reason
        : data.latest_triage_reason;

  const statusMeta =
    risk === "red"
      ? { dot: "bg-rose-600", label: "Urgent review" }
      : risk === "amber"
        ? { dot: "bg-amber-500", label: "Needs attention" }
        : { dot: "bg-[#2B6433]", label: "Stable" };

  const todayTakenIds = new Set(
    (data.today_med_logs ?? []).filter((l) => l.taken).map((l) => l.med_id)
  );
  const allMeds = patient.medications_json ?? [];
  const filteredMeds =
    medSlotFilter === "all"
      ? allMeds
      : allMeds.filter((m) => m.slot === medSlotFilter);

  const cleanWaPhone = patient.caregiver_phone.replace(/[^\d]/g, "");
  const pairingPath = patient.pairing_code
    ? `/p/${patient.pairing_code}`
    : "/patient";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const fullPairingUrl = `${origin}${pairingPath}`;

  const latestBpSys = stats.latestBp?.systolic;
  const latestBpDia = stats.latestBp?.diastolic;
  const bpAboveTarget =
    latestBpSys != null &&
    latestBpDia != null &&
    (latestBpSys > (patient.target_systolic || 140) ||
      latestBpDia > (patient.target_diastolic || 90));

  const latestSugarVal = stats.latestSugar?.sugar_mg_dl;
  const sugarAboveTarget =
    latestSugarVal != null &&
    latestSugarVal > (patient.target_sugar_max || 180);

  const parentAppLabel = isUr ? "والدین ایپ" : "Pair Phone";

  const slotLabel = (slot: "subah" | "dopahar" | "raat") => {
    if (slot === "subah") return t.patient.slotSubah;
    if (slot === "dopahar") return t.patient.slotDopahar;
    return t.patient.slotRaat;
  };

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden bg-[#F6F4F1] text-[#28030F] flex flex-col lg:flex-row"
      dir="ltr"
    >
      {/* MOBILE HEADER BAR */}
      <div className="no-print flex items-center justify-between border-b border-[#EAE3DC] bg-white px-3 py-2.5 lg:hidden">
        <button
          type="button"
          onClick={() => {
            setSection("overview");
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2 min-w-0 cursor-pointer"
        >
          <BotanicalMark size={16} />
          <span className="font-editorial text-lg text-[#28030F]">
            {t.brand.name}
          </span>
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="rounded-lg bg-[#28030F] px-2.5 py-1.5 text-[11px] font-medium text-[#FCFAF8] cursor-pointer"
          >
            PWA
          </button>
          <LanguageDropdown variant="icon" />
          <button
            type="button"
            aria-label="Toggle workspace menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] text-[#28030F] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* LEFT SIDEBAR RAIL (Compact 220px, Zero Billing Clutter in Primary Nav) */}
      <aside
        className={`no-print w-full lg:w-[220px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#EAE3DC] bg-white flex-col justify-between p-4 lg:sticky lg:top-0 lg:h-screen ${
          mobileMenuOpen ? "flex" : "hidden lg:flex"
        }`}
      >
        <div className="space-y-6 overflow-y-auto pr-0.5">
          {/* Workspace Brand (Stays inside Dashboard) */}
          <div className="hidden lg:flex items-center px-2 pt-1">
            <button
              type="button"
              onClick={() => setSection("overview")}
              className="flex items-center gap-2 cursor-pointer"
            >
              <BotanicalMark size={15} />
              <span className="font-editorial text-lg tracking-tight text-[#28030F]">
                {t.brand.name}
              </span>
            </button>
          </div>

          {/* Primary Care Nav */}
          <div className="space-y-1">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#9E8B90]">
              Workspace
            </p>
            <button
              type="button"
              onClick={() => {
                setSection("overview");
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition cursor-pointer ${copyFont} ${
                section === "overview"
                  ? "bg-[#28030F] text-[#FCFAF8]"
                  : "text-[#6F5A60] hover:bg-[#F6F2ED] hover:text-[#28030F]"
              }`}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              <span>{isUr ? "جائزہ" : "Overview"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection("meds");
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition cursor-pointer ${copyFont} ${
                section === "meds"
                  ? "bg-[#28030F] text-[#FCFAF8]"
                  : "text-[#6F5A60] hover:bg-[#F6F2ED] hover:text-[#28030F]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Pill className="h-4 w-4 shrink-0" />
                <span>{isUr ? "دوائیاں" : "Medications"}</span>
              </span>
              <span
                className={`font-data rounded-md px-1.5 py-0.5 text-[10px] ${
                  section === "meds"
                    ? "bg-white/15 text-[#FCFAF8]"
                    : "bg-[#F6F2ED] text-[#6F5A60]"
                }`}
              >
                {todayTakenIds.size}/{allMeds.length}
              </span>
            </button>
          </div>

          {/* Care Tools Nav */}
          <div className="space-y-1">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#9E8B90]">
              Care Tools
            </p>
            <Link
              href={`/brief?patientId=${data.patient.id}`}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#6F5A60] transition hover:bg-[#F6F2ED] hover:text-[#28030F] ${copyFont}`}
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span>{t.dashboard.viewBrief}</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setLimitsOpen(true);
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#6F5A60] transition hover:bg-[#F6F2ED] hover:text-[#28030F] cursor-pointer ${copyFont}`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>{isUr ? "محفوظ حدود" : "Safe Targets"}</span>
            </button>

            <Link
              href="/onboarding?from=dashboard"
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#6F5A60] transition hover:bg-[#F6F2ED] hover:text-[#28030F] ${copyFont}`}
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{t.dashboard.addPatient}</span>
            </Link>
          </div>
        </div>

        {/* Bottom Sidebar Footer: Settings & Sign Out */}
        <div className="mt-4 space-y-0.5 border-t border-[#EAE3DC] pt-3">
          <button
            type="button"
            onClick={() => {
              setSection("settings");
              setMobileMenuOpen(false);
            }}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition cursor-pointer ${copyFont} ${
              section === "settings"
                ? "bg-[#28030F] text-[#FCFAF8]"
                : "text-[#6F5A60] hover:bg-[#F6F2ED] hover:text-[#28030F]"
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{isUr ? "سیٹنگز اور پلان" : "Settings & Plan"}</span>
          </button>

          <button
            type="button"
            onClick={() => setSignOutConfirmOpen(true)}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#6F5A60] transition hover:bg-[#F6F2ED] hover:text-[#28030F] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{isUr ? "سائن آؤٹ" : "Sign Out"}</span>
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE CONTENT */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 64px TOP UTILITY BAR WITH HEADER PARENT SELECTOR DROPDOWN */}
        <header className="no-print sticky top-0 z-20 flex h-16 w-full items-center justify-between gap-3 border-b border-[#EAE3DC] bg-white/95 px-3 backdrop-blur-md">
          <div ref={patientMenuRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => setPatientMenuOpen((v) => !v)}
              aria-expanded={patientMenuOpen}
              className="group flex items-center gap-2.5 rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 py-1.5 text-left transition hover:border-[#D5CCC3] hover:bg-white cursor-pointer max-w-full"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#28030F] text-xs font-semibold text-[#FCFAF8]">
                {data.patient.name.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span
                  className={`block truncate text-sm font-semibold text-[#28030F] ${displayFontClass(
                    data.patient.name,
                    false
                  )}`}
                >
                  {data.patient.name}
                </span>
                <span className="block truncate text-[10px] text-[#6F5A60]">
                  Age {data.patient.age} ·{" "}
                  {data.patient.conditions?.[0] || "General Care"}
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#6F5A60] transition ${
                  patientMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {patientMenuOpen && (
              <div className="absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-[#EAE3DC] bg-white p-1.5 shadow-heidi-md">
                <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8A757B]">
                  {t.dashboard.switchPatient}
                </p>
                <div className="max-h-56 space-y-0.5 overflow-y-auto">
                  {data.patients.map((p) => {
                    const active = p.id === patient.id;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center gap-1 rounded-xl px-1.5 py-1 transition ${
                          active
                            ? "bg-[#F6F2ED] text-[#28030F]"
                            : "text-[#6F5A60] hover:bg-[#FCFAF8] hover:text-[#28030F]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPatientId(p.id);
                            void fetchDashboard(false, p.id);
                            setPatientMenuOpen(false);
                          }}
                          className={`flex min-w-0 flex-1 items-center justify-between gap-2 px-1 py-1 text-left text-xs cursor-pointer ${
                            active ? "font-semibold text-[#28030F]" : ""
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate">{p.name}</p>
                            <p className="truncate text-[10px] text-[#8A757B]">
                              Age {p.age} · {p.conditions?.[0] || "Care"}
                            </p>
                          </div>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#28030F]" />}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${p.name}`}
                          title={`Delete ${p.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPatientMenuOpen(false);
                            setDeleteTarget({ id: p.id, name: p.name });
                          }}
                          className="shrink-0 rounded-lg p-1.5 text-[#8A757B] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1 border-t border-[#EAE3DC] pt-1">
                  <Link
                    href="/onboarding?from=dashboard"
                    onClick={() => setPatientMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#28030F] hover:bg-[#F6F2ED]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.dashboard.addPatient}</span>
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden md:inline-flex h-9 items-center gap-2 rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 text-xs text-[#6F5A60] transition hover:border-[#D5CCC3] hover:text-[#28030F] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search</span>
              <kbd className="font-data rounded border border-[#EAE3DC] bg-white px-1.5 py-0.5 text-[10px] text-[#9E8B90]">
                ⌘K
              </kbd>
            </button>

            <div className="hidden lg:block">
              <LanguageDropdown variant="icon" />
            </div>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#28030F] px-3.5 text-xs font-medium text-[#FCFAF8] transition hover:bg-[#3e0b1b] cursor-pointer ${copyFont}`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>{parentAppLabel}</span>
            </button>
          </div>
        </header>

        <main className="w-full min-w-0 flex-1 p-3 space-y-3">
          {/* Emergency Banner if Red Alert Active */}
          {data.is_emergency && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
              <div className="flex items-start gap-3 min-w-0">
                <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div className="min-w-0">
                  <p className={`text-sm font-semibold text-rose-900 ${copyFont}`}>
                    {t.emergency.title}
                  </p>
                  <p className={`text-xs text-rose-700 mt-0.5 ${copyFont}`}>
                    {localizedReason}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <a
                  href="tel:1122"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  <span>1122</span>
                </a>
                {cleanWaPhone && (
                  <a
                    href={`https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(data.latest_whatsapp_preview || localizedReason)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-800 hover:bg-rose-100/50"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* OVERVIEW SECTION */}
          {section === "overview" && (
            <div className="space-y-3">
              {/* Row 1: 4-KPI Bento Strip */}
              <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {/* KPI 1: Blood Pressure */}
                <div className="min-w-0 rounded-2xl border border-[#EAE3DC] bg-white p-5 space-y-2.5 shadow-heidi-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm font-medium text-[#6F5A60] ${copyFont}`}>
                      {t.dashboard.latestBp}
                    </span>
                    <Activity className="h-4 w-4 shrink-0 text-[#9E8B90]" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-data text-2xl font-medium text-[#28030F]">
                      {latestBpSys != null && latestBpDia != null
                        ? `${latestBpSys}/${latestBpDia}`
                        : "—"}
                    </p>
                    {bpAboveTarget && (
                      <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700">
                        High
                      </span>
                    )}
                  </div>
                  <p className="font-data text-[11px] text-[#8A757B]">
                    Target ≤ {data.patient.target_systolic}/
                    {data.patient.target_diastolic} mmHg
                  </p>
                </div>

                {/* KPI 2: Blood Sugar */}
                <div className="min-w-0 rounded-2xl border border-[#EAE3DC] bg-white p-5 space-y-2.5 shadow-heidi-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm font-medium text-[#6F5A60] ${copyFont}`}>
                      {t.dashboard.latestSugar}
                    </span>
                    <Droplets className="h-4 w-4 shrink-0 text-[#9E8B90]" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-data text-2xl font-medium text-[#28030F]">
                      {latestSugarVal != null ? `${latestSugarVal}` : "—"}
                      {latestSugarVal != null && (
                        <span className="ml-1 text-xs font-normal text-[#8A757B]">
                          mg/dL
                        </span>
                      )}
                    </p>
                    {sugarAboveTarget && (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                        Elevated
                      </span>
                    )}
                  </div>
                  <p className="font-data text-[11px] text-[#8A757B]">
                    Target ≤ {data.patient.target_sugar_max} mg/dL
                  </p>
                </div>

                {/* KPI 3: Medication Adherence */}
                <div className="min-w-0 rounded-2xl border border-[#EAE3DC] bg-white p-5 space-y-2.5 shadow-heidi-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm font-medium text-[#6F5A60] ${copyFont}`}>
                      {t.dashboard.medAdherence}
                    </span>
                    <span className="font-data shrink-0 text-xs font-medium text-[#6F5A60]">
                      {todayTakenIds.size}/{allMeds.length} today
                    </span>
                  </div>
                  <p className="font-data text-2xl font-medium text-[#28030F]">
                    {stats.adherencePct}%
                  </p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-striped-track border border-[#EAE3DC]">
                    <div
                      className="h-full rounded-full bg-[#28030F] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, stats.adherencePct)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* KPI 4: Care Status & Active Alerts */}
                <div className="min-w-0 rounded-2xl border border-[#EAE3DC] bg-white p-5 space-y-2 shadow-heidi-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm font-medium text-[#6F5A60] ${copyFont}`}>
                      {t.dashboard.activeAlerts}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#6F5A60]">
                      <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                      <span>{statusMeta.label}</span>
                    </span>
                  </div>
                  <p className="font-data text-2xl font-medium text-[#28030F]">
                    {data.active_alerts.length}
                  </p>
                  <p
                    className={`line-clamp-2 text-xs sm:text-[13px] leading-relaxed text-[#6F5A60] ${
                      hasArabicScript(localizedReason) ? "urdu-copy text-sm" : ""
                    }`}
                  >
                    {localizedReason}
                  </p>
                </div>
              </section>

              {/* Row 2: Balanced 8 + 4 Grid (Vitals Chart + Alerts & Meter Snaps) */}
              <section className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-stretch">
                {/* Left 8 Cols: Vitals Trend Chart */}
                <div className="lg:col-span-8 min-w-0 flex flex-col justify-between rounded-2xl border border-[#EAE3DC] bg-white p-4 sm:p-5 space-y-3 shadow-heidi-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className={`text-[15px] font-semibold text-[#28030F] ${copyFont}`}>
                        {chartTab === "bp"
                          ? t.dashboard.bpChartTitle
                          : t.dashboard.sugarChartTitle}
                      </h2>
                      <p className="text-xs text-[#6F5A60]">
                        {chartTab === "bp"
                          ? `Target ≤ ${data.patient.target_systolic}/${data.patient.target_diastolic} mmHg`
                          : `Target ≤ ${data.patient.target_sugar_max} mg/dL`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="inline-flex rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] p-0.5 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => setChartTab("bp")}
                          className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                            chartTab === "bp"
                              ? "bg-white text-[#28030F] shadow-heidi-xs"
                              : "text-[#6F5A60] hover:text-[#28030F]"
                          }`}
                        >
                          Blood Pressure
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartTab("sugar")}
                          className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                            chartTab === "sugar"
                              ? "bg-white text-[#28030F] shadow-heidi-xs"
                              : "text-[#6F5A60] hover:text-[#28030F]"
                          }`}
                        >
                          Blood Sugar
                        </button>
                      </div>

                      <div className="inline-flex rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] p-0.5 text-[11px] font-medium">
                        <button
                          type="button"
                          onClick={() => setTimeWindow(7)}
                          className={`font-data rounded-lg px-2 py-1 transition cursor-pointer ${
                            timeWindow === 7
                              ? "bg-[#28030F] text-white"
                              : "text-[#6F5A60]"
                          }`}
                        >
                          7D
                        </button>
                        <button
                          type="button"
                          onClick={() => setTimeWindow(14)}
                          className={`font-data rounded-lg px-2 py-1 transition cursor-pointer ${
                            timeWindow === 14
                              ? "bg-[#28030F] text-white"
                              : "text-[#6F5A60]"
                          }`}
                        >
                          14D
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setLogVitalType(chartTab);
                          setLogVitalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#EAE3DC] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#28030F] hover:bg-[#F6F2ED] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{isUr ? "ریڈنگ درج کریں" : "Log Reading"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="h-[260px] w-full min-w-0">
                    {chartTab === "bp" ? (
                      bpChartData.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[#EAE3DC] bg-[#FCFAF8] text-center p-6">
                          <Activity className="mb-2 h-5 w-5 text-[#9E8B90]" />
                          <p className="text-xs font-medium text-[#28030F]">
                            No BP readings logged in last {timeWindow} days
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#6F5A60]">
                            Readings appear here when your parent scans their meter or shares numbers by voice.
                          </p>
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={bpChartData}>
                            <defs>
                              <linearGradient id="bpSysGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#28030F" stopOpacity={0.12} />
                                <stop offset="95%" stopColor="#28030F" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#EFE7E0" vertical={false} />
                            <XAxis
                              dataKey="date"
                              tick={{ fontSize: 11, fill: "#6F5A60" }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              domain={[50, 200]}
                              tick={{ fontSize: 11, fill: "#6F5A60" }}
                              axisLine={false}
                              tickLine={false}
                              width={32}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "#FFFFFF",
                                borderColor: "#EAE3DC",
                                borderRadius: "12px",
                                fontSize: "12px",
                                boxShadow: "0 4px 14px rgba(40,3,15,0.06)",
                              }}
                            />
                            <ReferenceLine
                              y={data.patient.target_systolic || 140}
                              stroke="#E11D48"
                              strokeDasharray="4 4"
                            />
                            <Area
                              type="monotone"
                              dataKey="systolic"
                              name="Systolic"
                              stroke="#28030F"
                              strokeWidth={2}
                              fill="url(#bpSysGrad)"
                            />
                            <Area
                              type="monotone"
                              dataKey="diastolic"
                              name="Diastolic"
                              stroke="#8A757B"
                              strokeWidth={1.75}
                              fillOpacity={0}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      )
                    ) : sugarChartData.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[#EAE3DC] bg-[#FCFAF8] text-center p-6">
                        <Droplets className="mb-2 h-5 w-5 text-[#9E8B90]" />
                        <p className="text-xs font-medium text-[#28030F]">
                          No Sugar readings logged in last {timeWindow} days
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6F5A60]">
                          Glucometer snaps or voice logs plot here automatically.
                        </p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={sugarChartData}>
                          <defs>
                            <linearGradient id="sugarGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#28030F" stopOpacity={0.12} />
                              <stop offset="95%" stopColor="#28030F" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EFE7E0" vertical={false} />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 11, fill: "#6F5A60" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[60, 320]}
                            tick={{ fontSize: 11, fill: "#6F5A60" }}
                            axisLine={false}
                            tickLine={false}
                            width={32}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#FFFFFF",
                              borderColor: "#EAE3DC",
                              borderRadius: "12px",
                              fontSize: "12px",
                              boxShadow: "0 4px 14px rgba(40,3,15,0.06)",
                            }}
                          />
                          <ReferenceLine
                            y={data.patient.target_sugar_max || 180}
                            stroke="#D97706"
                            strokeDasharray="4 4"
                          />
                          <Area
                            type="monotone"
                            dataKey="sugar"
                            name="Glucose (mg/dL)"
                            stroke="#28030F"
                            strokeWidth={2}
                            fill="url(#sugarGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                {/* Right 4 Cols: Alerts Queue + Meter Photo Snaps */}
                <div className="lg:col-span-4 min-w-0 flex flex-col gap-3">
                  <div className="flex-1 rounded-2xl border border-[#EAE3DC] bg-white p-4 space-y-3 shadow-heidi-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className={`text-[15px] font-semibold text-[#28030F] ${copyFont}`}>
                        {t.dashboard.alertsPanelTitle}
                      </h2>
                      <span className="font-data rounded-md bg-[#F6F2ED] px-2 py-0.5 text-xs font-medium text-[#6F5A60]">
                        {data.active_alerts.length}
                      </span>
                    </div>

                    {data.active_alerts.length === 0 ? (
                      <div className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-1">
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#28030F]">
                          <CheckCircle2 className="h-4 w-4 text-[#6F5A60]" />
                          <span className={copyFont}>{t.dashboard.noAlertsTitle}</span>
                        </div>
                        <p className={`text-sm leading-relaxed text-[#6F5A60] ${copyFont}`}>
                          {t.dashboard.noAlertsSubtitle}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[200px] overflow-y-auto pr-1">
                        {data.active_alerts.map((al) => (
                          <div
                            key={al.id}
                            className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                                  al.risk_level === "red"
                                    ? "text-rose-700"
                                    : "text-amber-700"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    al.risk_level === "red"
                                      ? "bg-rose-600"
                                      : "bg-amber-500"
                                  }`}
                                />
                                <span>
                                  {al.risk_level === "red"
                                    ? isUr
                                      ? "فوری توجہ"
                                      : "Urgent Alert"
                                    : isUr
                                      ? "توجہ درکار"
                                      : "Attention Needed"}
                                </span>
                              </span>
                              <span className="font-data text-[10px] text-[#9E8B90]">
                                {formatTimeLabel(al.created_at)}
                              </span>
                            </div>
                            <p
                              className={`text-sm text-[#6F5A60] leading-relaxed break-words ${
                                hasArabicScript(al.reason) ? "urdu-copy" : ""
                              }`}
                            >
                              {al.reason}
                            </p>
                            <div className="flex items-center gap-2 pt-0.5">
                              <button
                                type="button"
                                disabled={resolvingId === al.id}
                                onClick={() => void handleAcknowledge(al.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#28030F] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#3e0b1b] disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="h-3 w-3" />
                                <span>{t.dashboard.acknowledge}</span>
                              </button>
                              {cleanWaPhone && (
                                <a
                                  href={`https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(al.reason)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#EAE3DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#28030F] hover:bg-[#F6F2ED]"
                                >
                                  <MessageCircle className="h-3 w-3 text-[#6F5A60]" />
                                  <span>WhatsApp</span>
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Meter Photo Snaps — Consistent 15px Header, No Icon */}
                  <div className="shrink-0 rounded-2xl border border-[#EAE3DC] bg-white p-4 space-y-3 shadow-heidi-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className={`text-[15px] font-semibold text-[#28030F] ${copyFont}`}>
                        {isUr ? "میٹر تصاویر" : "Recent Meter Snaps"}
                      </h2>
                      <span className="font-data text-xs text-[#8A757B]">
                        {photoLogs.length} photos
                      </span>
                    </div>

                    {photoLogs.length === 0 ? (
                      <p className={`rounded-xl border border-dashed border-[#EAE3DC] bg-[#FCFAF8] px-3 py-4 text-center text-sm text-[#6F5A60] ${copyFont}`}>
                        {isUr
                          ? "میٹر کی تصاویر اسکین ہوتے ہی یہاں نظر آئیں گی۔"
                          : "BP or sugar meter photos appear here once scanned."}
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {photoLogs.map((v) => (
                          <div
                            key={v.id}
                            className="overflow-hidden rounded-xl border border-[#EAE3DC] bg-[#FCFAF8]"
                          >
                            {v.image_url && (
                              <img
                                src={v.image_url}
                                alt="Meter reading"
                                className="h-14 w-full object-cover"
                              />
                            )}
                            <p className="font-data px-1.5 py-1 text-center text-[10px] font-medium text-[#28030F]">
                              {v.type === "bp"
                                ? `${v.systolic}/${v.diastolic}`
                                : `${v.sugar_mg_dl}`}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Row 3: Exact Aligned 8 + 4 Grid (Medications 8 cols + Voice Check-ins 4 cols) */}
              <section className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-start">
                {/* Left 8 Cols: Interactive Today's Medication Tracker */}
                <div className="lg:col-span-8 min-w-0 rounded-2xl border border-[#EAE3DC] bg-white p-4 space-y-3 shadow-heidi-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className={`text-[15px] font-semibold text-[#28030F] ${copyFont}`}>
                        {t.dashboard.todayMedsTitle}
                      </h2>
                      <p className="text-xs text-[#6F5A60]">
                        Click a dose to toggle today&apos;s status
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection("meds")}
                      className="shrink-0 text-xs font-medium text-[#28030F] underline underline-offset-4 hover:text-[#6F5A60] cursor-pointer"
                    >
                      All schedule →
                    </button>
                  </div>

                  {allMeds.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#EAE3DC] bg-[#FCFAF8] p-6 text-center text-xs text-[#6F5A60]">
                      No scheduled medications yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#EFE8E0]">
                      {allMeds.map((med) => {
                        const taken = todayTakenIds.has(med.id);
                        return (
                          <div
                            key={med.id}
                            className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-[#28030F]">
                                {med.name}
                              </p>
                              <p className="truncate text-xs text-[#6F5A60]">
                                {med.dosage} · {med.time_label} ·{" "}
                                <span className={copyFont}>{slotLabel(med.slot)}</span>
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={togglingMedId === med.id}
                              onClick={() =>
                                void handleToggleMedFromDashboard(
                                  med.id,
                                  med.name,
                                  med.slot,
                                  taken
                                )
                              }
                              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition cursor-pointer ${copyFont} ${
                                taken
                                  ? "border-[#28030F] bg-[#28030F] text-white"
                                  : "border-[#EAE3DC] bg-[#FCFAF8] text-[#28030F] hover:bg-[#F6F2ED]"
                              }`}
                            >
                              {taken ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                <Circle className="h-3.5 w-3.5 text-[#9E8B90]" />
                              )}
                              <span>
                                {taken
                                  ? t.patient.medTaken
                                  : t.patient.medMarkTaken}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right 4 Cols: Modern Conversation Timeline (Consistent 15px Title, No Icon) */}
                <div className="lg:col-span-4 min-w-0 rounded-2xl border border-[#EAE3DC] bg-white p-4 space-y-3 shadow-heidi-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className={`text-[15px] font-semibold text-[#28030F] ${copyFont}`}>
                      {t.dashboard.recentCheckinsTitle}
                    </h2>
                    <span className="font-data text-xs text-[#8A757B]">
                      {recentCheckins.length} logs
                    </span>
                  </div>

                  {recentCheckins.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#EAE3DC] bg-[#FCFAF8] p-6 text-center space-y-1">
                      <p className={`text-sm font-medium text-[#28030F] ${copyFont}`}>
                        {isUr
                          ? "ابھی تک کوئی صوتی چیک ان ریکارڈ نہیں ہوا"
                          : "No voice check-ins logged yet"}
                      </p>
                      <p className={`text-sm text-[#6F5A60] ${copyFont}`}>
                        {isUr
                          ? "والدین ایپ میں اردو میں بات کریں گے تو نوٹس یہاں آئیں گے۔"
                          : "Check-in notes appear automatically after each Urdu conversation."}
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-[400px] divide-y divide-[#EFE8E0] overflow-y-auto pr-1">
                      {recentCheckins.map((c) => {
                        const parentText =
                          lang === "ur"
                            ? c.transcript_urdu
                            : lang === "roman"
                              ? c.transcript_roman || c.transcript_urdu
                              : c.transcript_en ||
                                c.transcript_roman ||
                                c.transcript_urdu;

                        const replyText =
                          lang === "ur"
                            ? c.agent_reply_urdu
                            : lang === "roman"
                              ? c.agent_reply_roman || c.agent_reply_urdu
                              : c.agent_reply_en || c.agent_reply_urdu;

                        return (
                          <div key={c.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#6F5A60] ${copyFont}`}>
                                <span className="h-1.5 w-1.5 rounded-full bg-[#28030F]" />
                                <span>
                                  {c.symptoms && c.symptoms.length > 0
                                    ? c.symptoms.join(", ")
                                    : isUr
                                      ? "صوتی بات چیت"
                                      : "Voice Check-in"}
                                </span>
                              </span>
                              <span className="font-data text-xs text-[#8A757B]">
                                {formatTimeLabel(c.created_at)}
                              </span>
                            </div>

                            <p
                              dir={hasArabicScript(parentText) ? "rtl" : "ltr"}
                              className={`text-sm font-medium leading-relaxed text-[#28030F] break-words ${
                                hasArabicScript(parentText) ? "urdu-copy text-right" : "text-left"
                              }`}
                            >
                              {parentText}
                            </p>

                            <div className="border-l-2 border-[#DFD5CB] pl-3">
                              <p
                                dir={hasArabicScript(replyText) ? "rtl" : "ltr"}
                                className={`text-sm leading-relaxed text-[#6F5A60] break-words ${
                                  hasArabicScript(replyText) ? "urdu-copy text-right" : "text-left"
                                }`}
                              >
                                {replyText}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* MEDICATIONS CARD GRID SECTION */}
          {section === "meds" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-[#EAE3DC] bg-white p-1 text-xs font-medium shadow-heidi-xs">
                  {(
                    [
                      { id: "all", label: isUr ? "تمام" : "All" },
                      { id: "subah", label: t.patient.slotSubah },
                      { id: "dopahar", label: t.patient.slotDopahar },
                      { id: "raat", label: t.patient.slotRaat },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMedSlotFilter(tab.id)}
                      className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${copyFont} ${
                        medSlotFilter === tab.id
                          ? "bg-[#28030F] text-white"
                          : "text-[#6F5A60] hover:text-[#28030F]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={openAddMedModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#28030F] px-4 py-2 text-xs font-medium text-[#FCFAF8] hover:bg-[#3e0b1b] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isUr ? "دوائی شامل کریں" : "Add Prescription"}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredMeds.map((med) => {
                  const taken = todayTakenIds.has(med.id);
                  return (
                    <div
                      key={med.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#EAE3DC] bg-white p-5 space-y-4 shadow-heidi-xs"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                taken
                                  ? "bg-[#28030F] text-white"
                                  : "bg-[#F6F2ED] text-[#28030F]"
                              }`}
                            >
                              <Pill className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-semibold text-[#28030F]">
                                {med.name}
                              </h3>
                              <p className="truncate text-xs text-[#6F5A60]">
                                {med.dosage}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-md border border-[#EAE3DC] bg-[#FCFAF8] px-2 py-0.5 text-[10px] font-medium text-[#6F5A60] ${copyFont}`}
                          >
                            {slotLabel(med.slot)}
                          </span>
                        </div>

                        {med.purpose && (
                          <p className="text-xs text-[#6F5A60]">{med.purpose}</p>
                        )}

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#6F5A60]">Daily Progress</span>
                            <span className="font-data font-medium text-[#28030F]">
                              {taken ? "1 / 1 taken" : "0 / 1 pending"}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-striped-track border border-[#EAE3DC]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                taken ? "w-full bg-[#28030F]" : "w-0"
                              }`}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#EAE3DC] pt-3">
                        <span className="font-data text-xs text-[#6F5A60]">
                          {med.time_label}
                        </span>
                        <button
                          type="button"
                          disabled={togglingMedId === med.id}
                          onClick={() =>
                            void handleToggleMedFromDashboard(
                              med.id,
                              med.name,
                              med.slot,
                              taken
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${copyFont} ${
                            taken
                              ? "border-[#28030F] bg-[#28030F] text-white"
                              : "border-[#EAE3DC] bg-[#FCFAF8] text-[#28030F] hover:bg-[#F6F2ED]"
                          }`}
                        >
                          {taken ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-[#9E8B90]" />
                          )}
                          <span>
                            {taken ? t.patient.medTaken : t.patient.medMarkTaken}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* PROPER SETTINGS & CONCISE PLAN SCREEN */}
          {section === "settings" && (
            <section className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-start">
              {/* Left 8 Cols: Account, Language & Care Rules */}
              <div className="lg:col-span-8 min-w-0 space-y-3">
                <div className="rounded-2xl border border-[#EAE3DC] bg-white p-4 space-y-3 shadow-heidi-xs">
                  <div className="border-b border-[#EAE3DC] pb-3">
                    <h2
                      className={`text-lg text-[#28030F] ${
                        isUr ? "urdu-display" : "font-editorial"
                      }`}
                    >
                      {isUr ? "اکاؤنٹ اور زبان" : "Account & Preferences"}
                    </h2>
                    <p className="text-xs text-[#6F5A60]">
                      Manage caregiver contact details and portal language.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3 text-xs">
                    <div>
                      <p className="text-[#8A757B]">Caregiver Name</p>
                      <p className="mt-1 font-medium text-[#28030F]">
                        {data.caregiver?.full_name || data.patient.caregiver_name}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#8A757B]">WhatsApp / Phone</p>
                      <p className="font-data mt-1 font-medium text-[#28030F]">
                        {data.caregiver?.phone || data.patient.caregiver_phone}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#8A757B]">Email</p>
                      <p className="mt-1 truncate font-medium text-[#28030F]">
                        {data.caregiver?.email || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE3DC] pt-4">
                    <div>
                      <p className="text-xs font-medium text-[#28030F]">
                        Portal Display Language
                      </p>
                      <p className="text-[11px] text-[#6F5A60]">
                        Applies instantly without changing card layout
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] p-1 text-xs font-medium">
                      {(
                        [
                          { id: "en", label: "English" },
                          { id: "ur", label: "اردو" },
                          { id: "roman", label: "Roman" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setLang(opt.id)}
                          className={`rounded-lg px-3 py-1 transition cursor-pointer ${
                            lang === opt.id
                              ? "bg-white text-[#28030F] shadow-heidi-xs"
                              : "text-[#6F5A60] hover:text-[#28030F]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Parent Profile & Alert Rules */}
                <div className="rounded-2xl border border-[#EAE3DC] bg-white p-5 space-y-4 shadow-heidi-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE3DC] pb-3">
                    <div>
                      <h3 className="font-editorial text-lg text-[#28030F]">
                        Care Monitoring — {data.patient.name}
                      </h3>
                      <p className="text-xs text-[#6F5A60]">
                        Thresholds, companion voice, and parent phone access
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLimitsOpen(true)}
                      className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 py-1.5 text-xs font-medium text-[#28030F] hover:bg-[#F6F2ED] cursor-pointer"
                    >
                      Edit Targets
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3 text-xs">
                    <div>
                      <p className="text-[#8A757B]">BP Alert Threshold</p>
                      <p className="font-data mt-1 font-medium text-[#28030F]">
                        ≤ {data.patient.target_systolic}/{data.patient.target_diastolic} mmHg
                      </p>
                    </div>
                    <div>
                      <p className="text-[#8A757B]">Sugar Alert Threshold</p>
                      <p className="font-data mt-1 font-medium text-[#28030F]">
                        ≤ {data.patient.target_sugar_max} mg/dL
                      </p>
                    </div>
                    <div>
                      <p className="text-[#8A757B]">Urdu Companion Voice</p>
                      <div className="mt-1.5 inline-flex rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] p-0.5">
                        {(["Kore", "Charon"] as const).map((persona) => {
                          const active =
                            (patient.voice_persona || "Kore") === persona;
                          return (
                            <button
                              key={persona}
                              type="button"
                              disabled={savingVoice}
                              onClick={() => void handleVoiceChange(persona)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                                active
                                  ? "bg-white text-[#28030F] shadow-heidi-xs"
                                  : "text-[#6F5A60] hover:text-[#28030F]"
                              }`}
                            >
                              {persona === "Kore" ? "Kore (Female)" : "Charon (Male)"}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE3DC] pt-4 text-xs">
                    <div>
                      <p className="text-[#8A757B]">Parent Pairing Code</p>
                      <p className="font-data mt-0.5 text-sm font-medium text-[#28030F]">
                        {data.patient.pairing_code || "PAIRED"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShareOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#28030F] px-3.5 py-2 text-xs font-medium text-[#FCFAF8] hover:bg-[#3e0b1b] cursor-pointer"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>Pair Phone Link</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            id: data.patient!.id,
                            name: data.patient!.name,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{isUr ? "والد/والدہ حذف کریں" : "Delete Parent"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 4 Cols: Simple Plan Info Card */}
              <div className="lg:col-span-4 min-w-0 rounded-2xl border border-[#EAE3DC] bg-white p-5 space-y-4 shadow-heidi-xs">
                <div className="flex items-start justify-between gap-2 border-b border-[#EAE3DC] pb-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#8A757B]">
                      Current Plan
                    </p>
                    <h3 className="font-editorial mt-0.5 text-xl text-[#28030F]">
                      {data.subscription?.plan_name || "Starter Trial"}
                    </h3>
                  </div>
                  <span className="rounded-md border border-[#EAE3DC] bg-[#FCFAF8] px-2 py-0.5 text-[11px] font-medium capitalize text-[#28030F]">
                    {data.subscription?.status || "Active"}
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6F5A60]">Billing Cycle</span>
                    <span className="font-medium capitalize text-[#28030F]">
                      {data.subscription?.billing_cycle || "Monthly"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6F5A60]">Plan Rate</span>
                    <span className="font-data font-medium text-[#28030F]">
                      {data.subscription?.price_pkr
                        ? `Rs. ${data.subscription.price_pkr.toLocaleString()}`
                        : "Rs. 0 (Free)"}
                    </span>
                  </div>
                  {data.subscription?.renews_at && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#6F5A60]">Renews On</span>
                      <span className="font-data font-medium text-[#28030F]">
                        {formatDateLabel(data.subscription.renews_at)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="border-t border-[#EAE3DC] pt-3 space-y-2">
                  <p className="text-[11px] font-medium text-[#6F5A60]">
                    Switch Plan Tier
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {t.marketing.plans.map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => setBillingPlan(p.code)}
                        className={`rounded-xl border px-2 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                          billingPlan === p.code
                            ? "border-[#28030F] bg-[#28030F] text-white"
                            : "border-[#EAE3DC] bg-[#FCFAF8] text-[#6F5A60] hover:text-[#28030F]"
                        }`}
                      >
                        {p.code === "free"
                          ? "Starter"
                          : p.code === "family"
                            ? "Family"
                            : "Clinic"}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={upgradingPlan}
                    onClick={() => void handleSwitchPlan()}
                    className="h-9 w-full rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] text-xs font-medium text-[#28030F] hover:bg-[#EFE8E0] disabled:opacity-50 cursor-pointer"
                  >
                    {upgradingPlan ? "Updating..." : "Update Plan"}
                  </button>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* PARENT PWA SHARE MODAL */}
      {shareOpen && (
        <div
          dir="ltr"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#28030F]/30 p-4 backdrop-blur-xs"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[24px] border border-[#EAE3DC] bg-white p-6 shadow-heidi-md space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EAE3DC] pb-3.5">
              <div>
                <h3
                  className={`text-xl text-[#28030F] ${
                    isUr ? "urdu-display" : "font-editorial"
                  }`}
                >
                  {isUr
                    ? "والدین فون ایپ انسٹال کریں"
                    : "Pair Parent Phone (PWA)"}
                </h3>
                <p className={`text-xs text-[#6F5A60] mt-0.5 ${copyFont}`}>
                  {isUr
                    ? "بغیر پاسورڈ — براہ راست اردو میں کھلتی ہے"
                    : "Zero password — opens directly in Urdu"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="rounded-lg p-1.5 text-[#6F5A60] hover:bg-[#F6F2ED] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#EAE3DC] bg-[#F6F2ED]/80 p-5 space-y-2.5">
              <p className={`text-[11px] font-semibold uppercase tracking-wider text-[#6F5A60] ${copyFont}`}>
                {isUr ? "خاندانی پیئرنگ کوڈ" : "Family Pairing Code"}
              </p>
              <p className="font-data text-3xl font-medium tracking-tight text-[#28030F]">
                {data.patient.pairing_code || "PAIRED"}
              </p>
              <p className="font-data rounded-xl border border-[#EAE3DC] bg-white px-3 py-2 text-xs text-[#6F5A60] break-all">
                {fullPairingUrl}
              </p>
            </div>

            <div className={`rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-1 text-xs text-[#6F5A60] ${copyFont}`}>
              <p className="font-medium text-[#28030F]">
                {isUr
                  ? "والدین کے فون پر انسٹال کرنے کا طریقہ:"
                  : "How to install on your parent's phone:"}
              </p>
              <p>1. Open link in Chrome (Android) or Safari (iPhone).</p>
              <p>2. Tap &ldquo;Install App&rdquo; or &ldquo;Add to Home Screen&rdquo;.</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(fullPairingUrl);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#28030F] text-xs font-medium text-[#FCFAF8] hover:bg-[#3e0b1b] cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedLink ? "Copied" : "Copy Link"}</span>
              </button>

              <Link
                href={pairingPath}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] text-xs font-medium text-[#28030F] hover:bg-[#EFE8E0]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{isUr ? "ایپ کھولیں" : "Open App"}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* SAFE TARGETS MODAL */}
      {limitsOpen && (
        <div
          dir="ltr"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#28030F]/30 p-4 backdrop-blur-xs"
          onClick={() => setLimitsOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-[24px] border border-[#EAE3DC] bg-white p-6 shadow-heidi-md space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EAE3DC] pb-3">
              <h3 className="font-editorial text-xl text-[#28030F]">
                Safe Vital Thresholds
              </h3>
              <button
                type="button"
                onClick={() => setLimitsOpen(false)}
                className="rounded-lg p-1 text-[#6F5A60] hover:bg-[#F6F2ED] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#6F5A60]">
                  Max Systolic (mmHg)
                </label>
                <input
                  type="number"
                  value={targetSys}
                  onChange={(e) => setTargetSys(e.target.value)}
                  className="font-data mt-1 h-10 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 text-sm text-[#28030F] focus:border-[#28030F] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6F5A60]">
                  Max Diastolic (mmHg)
                </label>
                <input
                  type="number"
                  value={targetDia}
                  onChange={(e) => setTargetDia(e.target.value)}
                  className="font-data mt-1 h-10 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 text-sm text-[#28030F] focus:border-[#28030F] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6F5A60]">
                  Max Glucose (mg/dL)
                </label>
                <input
                  type="number"
                  value={targetSugar}
                  onChange={(e) => setTargetSugar(e.target.value)}
                  className="font-data mt-1 h-10 w-full rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 text-sm text-[#28030F] focus:border-[#28030F] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={savingLimits}
              onClick={() => void handleSaveLimits()}
              className="h-10 w-full rounded-xl bg-[#28030F] text-xs font-medium text-white hover:bg-[#3e0b1b] disabled:opacity-50 cursor-pointer"
            >
              {savingLimits ? "Saving..." : "Save Targets"}
            </button>
          </div>
        </div>
      )}

      {/* ADD PRESCRIPTION / MEDICINE MODAL (In-Dashboard) */}
      {addMedOpen && (
        <div
          dir="ltr"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#28030F]/30 p-4 backdrop-blur-xs"
          onClick={() => setAddMedOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[24px] border border-[#EAE3DC] bg-white p-6 shadow-heidi-md space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EAE3DC] pb-3">
              <div>
                <h3 className="font-editorial text-lg text-[#28030F]">
                  {isUr
                    ? `نئی دوائیاں شامل کریں — ${data.patient.name}`
                    : `Add Medicines for ${data.patient.name}`}
                </h3>
                <p className="text-xs text-[#6F5A60]">
                  Scan a doctor&apos;s prescription or enter daily doses manually
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddMedOpen(false)}
                className="rounded-lg p-1.5 text-[#6F5A60] hover:bg-[#F6F2ED] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-dashed border-[#DFD5CC] bg-[#FCFAF8] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#28030F]">
                  Scan Prescription Photo (Parchi)
                </p>
                <p className="text-[11px] text-[#6F5A60]">
                  Autofills medicine names, dosages, and timings
                </p>
              </div>
              <input
                ref={modalParchiRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleScanModalParchi(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={scanningModalParchi}
                onClick={() => modalParchiRef.current?.click()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-white px-3 py-2 text-xs font-medium text-[#28030F] hover:bg-[#F6F2ED] cursor-pointer"
              >
                {scanningModalParchi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
                <span>{scanningModalParchi ? "Reading..." : "Upload Photo"}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {draftMeds.map((med, idx) => (
                <div
                  key={med.id}
                  className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#6F5A60]">
                      Medicine #{idx + 1}
                    </span>
                    {draftMeds.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftMeds((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#9E8B90] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      placeholder="Name (e.g. Glucophage)"
                      value={med.name}
                      onChange={(e) =>
                        setDraftMeds((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, name: e.target.value } : m
                          )
                        )
                      }
                      className="sm:col-span-5 h-9 rounded-lg border border-[#EAE3DC] bg-white px-2.5 text-xs text-[#28030F]"
                    />
                    <input
                      type="text"
                      placeholder="Dosage (500mg)"
                      value={med.dosage}
                      onChange={(e) =>
                        setDraftMeds((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, dosage: e.target.value } : m
                          )
                        )
                      }
                      className="sm:col-span-4 h-9 rounded-lg border border-[#EAE3DC] bg-white px-2.5 text-xs text-[#28030F]"
                    />
                    <input
                      type="text"
                      placeholder="8:30 AM"
                      value={med.time_label}
                      onChange={(e) =>
                        setDraftMeds((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, time_label: e.target.value } : m
                          )
                        )
                      }
                      className="font-data sm:col-span-3 h-9 rounded-lg border border-[#EAE3DC] bg-white px-2.5 text-xs text-[#28030F]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(["subah", "dopahar", "raat"] as const).map((slotId) => (
                      <button
                        key={slotId}
                        type="button"
                        onClick={() =>
                          setDraftMeds((prev) =>
                            prev.map((m, i) =>
                              i === idx
                                ? {
                                    ...m,
                                    slot: slotId,
                                    time_label:
                                      slotId === "subah"
                                        ? "8:30 AM"
                                        : slotId === "dopahar"
                                          ? "1:30 PM"
                                          : "9:00 PM",
                                  }
                                : m
                            )
                          )
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                          med.slot === slotId
                            ? "border-[#28030F] bg-[#28030F] text-white"
                            : "border-[#EAE3DC] bg-white text-[#6F5A60]"
                        }`}
                      >
                        {slotLabel(slotId)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setDraftMeds((prev) => [
                    ...prev,
                    {
                      id: `med-${Date.now()}`,
                      name: "",
                      dosage: "1 tablet",
                      slot: "raat",
                      time_label: "9:00 PM",
                      purpose: "",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[#28030F] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add another row</span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#EAE3DC] pt-3">
              <button
                type="button"
                onClick={() => setAddMedOpen(false)}
                className="h-9 rounded-xl border border-[#EAE3DC] bg-white px-4 text-xs font-medium text-[#6F5A60] hover:bg-[#F6F2ED] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingMeds || draftMeds.every((m) => !m.name.trim())}
                onClick={() => void handleSaveNewPrescriptions()}
                className="h-9 rounded-xl bg-[#28030F] px-5 text-xs font-medium text-white hover:bg-[#3e0b1b] disabled:opacity-50 cursor-pointer"
              >
                {savingMeds ? "Saving..." : "Save to Schedule"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOG MANUAL VITAL MODAL */}
      {logVitalOpen && (
        <div
          dir="ltr"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#28030F]/30 p-4 backdrop-blur-xs"
          onClick={() => !savingVital && setLogVitalOpen(false)}
        >
          <form
            onSubmit={(e) => void handleCaregiverLogVital(e)}
            className="w-full max-w-sm rounded-[24px] border border-[#EAE3DC] bg-white p-6 shadow-heidi-md space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EAE3DC] pb-3">
              <h3 className="font-editorial text-lg text-[#28030F]">
                {isUr ? "نئی ریڈنگ درج کریں" : "Log BP or Blood Sugar"}
              </h3>
              <button
                type="button"
                onClick={() => setLogVitalOpen(false)}
                className="rounded-lg p-1 text-[#6F5A60] hover:bg-[#F6F2ED] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="inline-flex w-full rounded-xl border border-[#EAE3DC] bg-[#F6F2ED] p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setLogVitalType("bp")}
                className={`flex-1 rounded-lg py-1.5 cursor-pointer ${
                  logVitalType === "bp"
                    ? "bg-white text-[#28030F] shadow-heidi-xs"
                    : "text-[#6F5A60]"
                }`}
              >
                Blood Pressure
              </button>
              <button
                type="button"
                onClick={() => setLogVitalType("sugar")}
                className={`flex-1 rounded-lg py-1.5 cursor-pointer ${
                  logVitalType === "sugar"
                    ? "bg-white text-[#28030F] shadow-heidi-xs"
                    : "text-[#6F5A60]"
                }`}
              >
                Blood Sugar
              </button>
            </div>

            {logVitalType === "bp" ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#6F5A60]">
                    Systolic (mmHg)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={280}
                    required
                    placeholder="130"
                    value={logSys}
                    onChange={(e) => setLogSys(e.target.value)}
                    className="font-data h-10 w-full rounded-xl border border-[#EAE3DC] px-3 text-sm text-[#28030F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#6F5A60]">
                    Diastolic (mmHg)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={180}
                    required
                    placeholder="82"
                    value={logDia}
                    onChange={(e) => setLogDia(e.target.value)}
                    className="font-data h-10 w-full rounded-xl border border-[#EAE3DC] px-3 text-sm text-[#28030F]"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs text-[#6F5A60]">
                  Blood Sugar (mg/dL)
                </label>
                <input
                  type="number"
                  min={20}
                  max={900}
                  required
                  placeholder="145"
                  value={logSugar}
                  onChange={(e) => setLogSugar(e.target.value)}
                  className="font-data h-10 w-full rounded-xl border border-[#EAE3DC] px-3 text-sm text-[#28030F]"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLogVitalOpen(false)}
                className="h-9 rounded-xl border border-[#EAE3DC] px-4 text-xs font-medium text-[#6F5A60] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingVital}
                className="h-9 rounded-xl bg-[#28030F] px-4 text-xs font-medium text-white hover:bg-[#3e0b1b] disabled:opacity-50 cursor-pointer"
              >
                {savingVital ? "Saving..." : "Save Reading"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE PARENT CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          dir="ltr"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#28030F]/30 p-4 backdrop-blur-xs"
          onClick={() => !deletingPatient && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-[24px] border border-[#EAE3DC] bg-white p-6 shadow-heidi-md space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="font-editorial text-lg text-[#28030F]">
                {isUr
                  ? `کیا ${deleteTarget.name} کو حذف کرنا ہے؟`
                  : `Delete ${deleteTarget.name}?`}
              </h3>
              <p className={`text-xs leading-relaxed text-[#6F5A60] ${copyFont}`}>
                {isUr
                  ? "اس سے والد/والدہ کی تمام ریڈنگز، دوائیں اور صوتی ریکارڈ ہمیشہ کے لیے ختم ہو جائیں گے۔"
                  : "This permanently removes their medications, vitals, alerts, and voice check-ins. The parent pairing code will stop working."}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingPatient}
                onClick={() => setDeleteTarget(null)}
                className="h-9 rounded-xl border border-[#EAE3DC] bg-white px-4 text-xs font-medium text-[#6F5A60] hover:bg-[#F6F2ED] hover:text-[#28030F] cursor-pointer disabled:opacity-50"
              >
                {isUr ? "منسوخ" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={deletingPatient}
                onClick={() => void handleDeletePatient()}
                className="h-9 rounded-xl bg-rose-600 px-4 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer disabled:opacity-60"
              >
                {deletingPatient
                  ? "Deleting..."
                  : isUr
                    ? "حذف کریں"
                    : "Delete Parent"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIGN OUT CONFIRMATION MODAL */}
      {signOutConfirmOpen && (
        <div
          dir="ltr"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#28030F]/30 p-4 backdrop-blur-xs"
          onClick={() => setSignOutConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-[24px] border border-[#EAE3DC] bg-white p-6 shadow-heidi-md space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="font-editorial text-lg text-[#28030F]">
                {isUr ? "کیا آپ سائن آؤٹ کرنا چاہتے ہیں؟" : "Sign out of SehatSaathi?"}
              </h3>
              <p className={`text-xs leading-relaxed text-[#6F5A60] ${copyFont}`}>
                {isUr
                  ? "سائن آؤٹ کے بعد والدین کی رپورٹس دیکھنے کے لیے دوبارہ لاگ ان کرنا ہوگا۔"
                  : "You will need to sign back in to manage medications and view alerts."}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSignOutConfirmOpen(false)}
                className="h-9 rounded-xl border border-[#EAE3DC] bg-white px-4 text-xs font-medium text-[#6F5A60] hover:bg-[#F6F2ED] hover:text-[#28030F] cursor-pointer"
              >
                {isUr ? "منسوخ" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSignOutConfirmOpen(false);
                  void handleSignOut();
                }}
                className="h-9 rounded-xl bg-[#28030F] px-4 text-xs font-medium text-white hover:bg-[#3e0b1b] cursor-pointer"
              >
                {isUr ? "سائن آؤٹ" : "Sign Out"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        patients={data.patients}
        currentPatient={data.patient}
        onSelectPatient={(id) => {
          setSelectedPatientId(id);
          void fetchDashboard(false, id);
        }}
        onSelectLang={setLang}
        onOpenShare={() => setShareOpen(true)}
        onOpenLimits={() => setLimitsOpen(true)}
        onNavigate={(href) => router.push(href)}
      />

      {toast && (
        <div
          dir="ltr"
          className={`fixed bottom-5 right-5 z-50 rounded-xl bg-[#28030F] px-4 py-2 text-xs font-medium text-[#FCFAF8] shadow-heidi-md ${copyFont}`}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function CaregiverDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F4F1] text-sm text-[#6F5A60]">
          Loading Caregiver Workspace...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
