"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Circle,
  Download,
  Heart,
  HeartHandshake,
  KeyRound,
  Loader2,
  Mic,
  PhoneCall,
  Pill,
  Send,
  Share,
  Smile,
  Sparkles,
  Undo2,
  Volume2,
  X,
} from "lucide-react";
import { BotanicalMark } from "@/components/BotanicalMark";
import { LanguageDropdown } from "@/components/LanguageDropdown";

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const raw = await res.text();
  if (!raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
import { VoiceOrb, type OrbState } from "@/components/VoiceOrb";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { displayFontClass, hasArabicScript } from "@/lib/i18n/textStyle";
import type { AppLang } from "@/lib/i18n/types";
import type { MedicationLog, Patient, RiskLevel } from "@/lib/types";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PatientDashboardData {
  ok: boolean;
  error?: string;
  patient?: Patient;
  today_med_logs?: MedicationLog[];
  current_risk?: RiskLevel;
  is_emergency?: boolean;
}

type TextScale = "sm" | "md" | "lg";

const SCALE_CLASSES: Record<
  TextScale,
  {
    greetingName: string;
    heading: string;
    body: string;
    reply: string;
    chip: string;
    medName: string;
    pad: string;
  }
> = {
  sm: {
    greetingName: "text-xl",
    heading: "text-lg",
    body: "text-sm",
    reply: "text-base",
    chip: "text-xs min-h-13 p-3",
    medName: "text-base",
    pad: "p-5",
  },
  md: {
    greetingName: "text-2xl",
    heading: "text-xl",
    body: "text-sm",
    reply: "text-[17px]",
    chip: "text-xs min-h-14 p-3.5",
    medName: "text-base",
    pad: "p-6",
  },
  lg: {
    greetingName: "text-[28px] leading-tight",
    heading: "text-2xl",
    body: "text-base",
    reply: "text-xl leading-relaxed",
    chip: "text-sm min-h-16 p-4",
    medName: "text-lg",
    pad: "p-6 sm:p-7",
  },
};

interface VoiceResponse {
  ok: boolean;
  error?: string;
  checkin?: {
    transcript_urdu: string;
    transcript_roman?: string;
    transcript_en?: string;
    meds_taken: boolean;
    symptoms: string[];
    severity: string;
    agent_reply_urdu: string;
    agent_reply_roman?: string;
    agent_reply_en?: string;
  };
  triage?: {
    risk_level: RiskLevel;
    is_emergency: boolean;
  };
}

interface VisionResponse {
  ok: boolean;
  needs_retry?: boolean;
  retry_message_urdu?: string;
  retry_message_roman?: string;
  retry_message_en?: string;
  confirmation_urdu?: string;
  confirmation_roman?: string;
  confirmation_en?: string;
  error?: string;
  vital?: {
    type: "bp" | "sugar";
    systolic: number | null;
    diastolic: number | null;
    sugar_mg_dl: number | null;
  };
  triage?: {
    risk_level: RiskLevel;
    is_emergency: boolean;
  };
}

function getCurrentTimeSlot(): "subah" | "dopahar" | "raat" {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "subah";
  if (hour >= 12 && hour < 17) return "dopahar";
  return "raat";
}

export function PatientAppView({
  patientIdentifier,
}: {
  patientIdentifier?: string;
}) {
  const { lang, setLang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"talk" | "scan" | "meds" | "help">(
    "talk"
  );
  const [medSlotFilter, setMedSlotFilter] = useState<
    "all" | "subah" | "dopahar" | "raat"
  >("all");
  const [patient, setPatient] = useState<Patient | null>(null);
  const [risk, setRisk] = useState<RiskLevel>("green");
  const [isEmergency, setIsEmergency] = useState(false);
  const [medTakenMap, setMedTakenMap] = useState<Record<string, boolean>>({});
  const [togglingMedId, setTogglingMedId] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<{
    medId: string;
    medName: string;
    slot: "subah" | "dopahar" | "raat";
    prevTaken: boolean;
  } | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [textScale, setTextScale] = useState<TextScale>("md");
  const initialLangAppliedRef = useRef(false);

  // PWA install prompt state
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalonePwa, setIsStandalonePwa] = useState(false);
  const [showIosInstallHint, setShowIosInstallHint] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);

  // Voice & Web Audio API Reactive State
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcriptInput, setTranscriptInput] = useState("");
  const [showTextBox, setShowTextBox] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [ttsState, setTtsState] = useState<"idle" | "loading" | "playing">(
    "idle"
  );
  const [lastSpokenUrdu, setLastSpokenUrdu] = useState<string | null>(null);
  const [voiceResult, setVoiceResult] = useState<VoiceResponse | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number>(0);

  // Vision scanner state
  const [visionLoading, setVisionLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [visionResult, setVisionResult] = useState<VisionResponse | null>(null);
  const [visionError, setVisionError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Manual BP / Sugar entry state
  const [manualType, setManualType] = useState<"bp" | "sugar">("bp");
  const [manualSys, setManualSys] = useState("");
  const [manualDia, setManualDia] = useState("");
  const [manualSugar, setManualSugar] = useState("");
  const [manualSaving, setManualSaving] = useState(false);

  const loadPatient = useCallback(async () => {
    try {
      const qs = patientIdentifier
        ? `?patientId=${encodeURIComponent(patientIdentifier)}`
        : "";
      const res = await fetch(`/api/dashboard${qs}`, { cache: "no-store" });
      const data = await parseJsonSafe<PatientDashboardData>(res);
      if (!res.ok || !data?.ok || !data.patient) {
        setNotFoundError(
          data?.error || "Invalid or expired family pairing code."
        );
        return;
      }

      setNotFoundError(null);
      setPatient(data.patient);
      if (data.current_risk) setRisk(data.current_risk);
      setIsEmergency(Boolean(data.is_emergency));
      const nextMap: Record<string, boolean> = {};
      for (const log of data.today_med_logs ?? []) {
        if (log.taken) nextMap[log.med_id] = true;
      }
      setMedTakenMap(nextMap);

      // Persist verified device pairing so PWA launches directly next time
      try {
        if (data.patient.pairing_code) {
          localStorage.setItem(
            "sehatsaathi:paired_code",
            data.patient.pairing_code
          );
          localStorage.setItem("sehatsaathi:paired_name", data.patient.name);
        }
      } catch {
        // Ignore storage write errors
      }

      // Paired Elderly App always initializes in pure Pakistani Urdu (or caregiver's chosen lang)
      if (!initialLangAppliedRef.current) {
        initialLangAppliedRef.current = true;
        const pLang = data.patient.preferred_lang;
        const targetLang: AppLang =
          pLang === "roman" || pLang === "en" ? pLang : "ur";
        setLang(targetLang);
      }
    } catch {
      setNotFoundError("Could not connect to SehatSaathi right now.");
    } finally {
      setLoadingInit(false);
    }
  }, [patientIdentifier, setLang]);

  useEffect(() => {
    void loadPatient();

    // Register PWA service worker and listen for native install prompt
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const standaloneMatch =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    setIsStandalonePwa(Boolean(standaloneMatch));

    try {
      if (localStorage.getItem("sehatsaathi:pwa_banner_dismissed") === "1") {
        setInstallBannerDismissed(true);
      }
    } catch {
      // Ignore storage read errors
    }

    const ua = window.navigator.userAgent;
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === "MacIntel" &&
        window.navigator.maxTouchPoints > 1);
    if (isIos && !standaloneMatch) {
      setShowIosInstallHint(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    const onReset = () => {
      setVoiceResult(null);
      setVoiceError(null);
      setVisionResult(null);
      setVisionError(null);
      setPreviewUrl(null);
      setTranscriptInput("");
      setLastSpokenUrdu(null);
      void loadPatient();
    };

    window.addEventListener("sehatsaathi:reset", onReset);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("sehatsaathi:reset", onReset);
      if (timerRef.current) clearInterval(timerRef.current);
      if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
      if (audioElRef.current) audioElRef.current.pause();
      if (audioCtxRef.current) void audioCtxRef.current.close();
    };
  }, [loadPatient]);

  async function handlePwaInstallClick() {
    if (installPrompt) {
      await installPrompt.prompt();
      const result = await installPrompt.userChoice;
      if (result.outcome === "accepted") {
        setInstallPrompt(null);
        setIsStandalonePwa(true);
      }
      return;
    }
    setIosGuideOpen(true);
  }

  function dismissInstallBanner() {
    setInstallBannerDismissed(true);
    try {
      localStorage.setItem("sehatsaathi:pwa_banner_dismissed", "1");
    } catch {
      // Ignore storage write errors
    }
  }

  function primeSafariAudio() {
    if (typeof window === "undefined") return;
    try {
      if (!audioElRef.current) {
        audioElRef.current = new Audio();
      }
      const el = audioElRef.current;
      // Silent tiny 1-sample WAV data URI unlocks Safari WebKit autoplay inside user gesture
      el.src =
        "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
      const p = el.play();
      if (p && typeof p.catch === "function") {
        p.then(() => {
          el.pause();
          el.currentTime = 0;
        }).catch(() => undefined);
      }
    } catch {
      // Ignore audio prime failures
    }
  }

  function speakBrowserFallback(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setTtsState("idle");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "ur-PK";
      utterance.rate = 0.92;
      utterance.onstart = () => setTtsState("playing");
      utterance.onend = () => {
        setAudioLevel(0);
        setTtsState("idle");
      };
      utterance.onerror = () => {
        setAudioLevel(0);
        setTtsState("idle");
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      setTtsState("idle");
    }
  }

  async function playNaturalUrduTts(urduScriptText: string) {
    const clean = urduScriptText.trim();
    if (!clean) return;
    setLastSpokenUrdu(clean);
    setTtsState("loading");

    try {
      const el = audioElRef.current ?? new Audio();
      audioElRef.current = el;
      el.pause();

      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: clean,
          provider: "auto",
          geminiVoice: patient?.voice_persona || "Kore",
        }),
      });

      if (!res.ok) {
        speakBrowserFallback(clean);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      el.src = url;

      // Subtle speaking amplitude animation synced to playback
      const pulseSpeaking = () => {
        if (!el.paused && !el.ended) {
          setAudioLevel(0.45 + Math.random() * 0.4);
          levelRafRef.current = requestAnimationFrame(pulseSpeaking);
        }
      };

      el.onplay = () => {
        setTtsState("playing");
        pulseSpeaking();
      };
      el.onended = () => {
        URL.revokeObjectURL(url);
        if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
        setAudioLevel(0);
        setTtsState("idle");
      };
      el.onerror = () => {
        URL.revokeObjectURL(url);
        if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
        setAudioLevel(0);
        speakBrowserFallback(clean);
      };
      await el.play();
    } catch {
      setAudioLevel(0);
      speakBrowserFallback(clean);
    }
  }

  async function submitVoiceText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || voiceLoading) return;
    primeSafariAudio();
    if (typeof navigator !== "undefined") navigator.vibrate?.(12);
    setVoiceLoading(true);
    setVoiceError(null);
    setVoiceResult(null);

    try {
      const res = await fetch("/api/agents/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient?.id ?? patientIdentifier,
          transcript: trimmed,
        }),
      });
      const data = await parseJsonSafe<VoiceResponse>(res);
      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.error ||
            (isUrdu
              ? "جواب آنے میں دیر ہو گئی، براہ کرم دوبارہ کوشش کریں۔"
              : "Check-in took too long. Please try again.")
        );
      }
      setVoiceResult(data);
      if (data.triage?.risk_level) setRisk(data.triage.risk_level);
      if (data.triage?.is_emergency) setIsEmergency(true);
      setTranscriptInput("");

      if (data.checkin?.agent_reply_urdu) {
        void playNaturalUrduTts(data.checkin.agent_reply_urdu);
      }
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : "Voice check-in error");
    } finally {
      setVoiceLoading(false);
    }
  }

  async function submitVoiceAudio(audioBlob: Blob) {
    setVoiceLoading(true);
    setVoiceError(null);
    setVoiceResult(null);

    try {
      const formData = new FormData();
      if (patient?.id || patientIdentifier) {
        formData.append("patientId", patient?.id ?? patientIdentifier ?? "");
      }
      const ext = audioBlob.type.includes("mp4") ? "mp4" : "webm";
      formData.append("audio", audioBlob, `checkin.${ext}`);

      const res = await fetch("/api/agents/voice", {
        method: "POST",
        body: formData,
      });
      const data = await parseJsonSafe<VoiceResponse>(res);
      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.error ||
            (isUrdu
              ? "جواب آنے میں دیر ہو گئی، براہ کرم دوبارہ کوشش کریں۔"
              : "Check-in took too long. Please try again.")
        );
      }
      setVoiceResult(data);
      if (data.triage?.risk_level) setRisk(data.triage.risk_level);
      if (data.triage?.is_emergency) setIsEmergency(true);

      if (data.checkin?.agent_reply_urdu) {
        void playNaturalUrduTts(data.checkin.agent_reply_urdu);
      }
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : "Audio check-in error");
    } finally {
      setVoiceLoading(false);
    }
  }

  async function handleOrbClick() {
    if (voiceLoading) return;
    if (typeof navigator !== "undefined") navigator.vibrate?.(15);

    if (isRecording) {
      primeSafariAudio();
      setIsRecording(false);
      mediaRecorderRef.current?.stop();
      return;
    }

    setVoiceError(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setShowTextBox(true);
      setVoiceError(t.patient.textFallbackPlaceholder);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      // Web Audio AnalyserNode for real-time decibel reactivity on VoiceOrb
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateLevel = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg =
          dataArray.reduce((sum, v) => sum + v, 0) / dataArray.length;
        setAudioLevel(Math.min(1, avg / 90));
        levelRafRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
        setAudioLevel(0);
        void audioCtx.close();

        const isAppleAudio =
          typeof navigator !== "undefined" &&
          /iPhone|iPad|iPod|Safari/i.test(navigator.userAgent) &&
          !/Chrome|CriOS|Android/i.test(navigator.userAgent);
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || (isAppleAudio ? "audio/mp4" : "audio/webm"),
        });
        if (blob.size > 0) void submitVoiceAudio(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch {
      setShowTextBox(true);
      setVoiceError(t.patient.textFallbackPlaceholder);
    }
  }

  async function handlePhotoSelected(file: File | undefined) {
    if (!file || visionLoading) return;
    setVisionError(null);
    setVisionResult(null);
    setPreviewUrl(URL.createObjectURL(file));
    setVisionLoading(true);

    try {
      const formData = new FormData();
      if (patient?.id || patientIdentifier) {
        formData.append("patientId", patient?.id ?? patientIdentifier ?? "");
      }
      formData.append("image", file);

      const res = await fetch("/api/agents/vision", {
        method: "POST",
        body: formData,
      });
      const data = await parseJsonSafe<VisionResponse>(res);
      if (!res.ok || !data) {
        throw new Error(
          data?.error ||
            (isUrdu
              ? "تصویر پڑھنے میں مسئلہ آیا، براہ کرم دوبارہ تصویر لیں۔"
              : "Scan failed. Please retake the photo.")
        );
      }
      setVisionResult(data);
      if (data.triage?.risk_level) setRisk(data.triage.risk_level);
      if (data.triage?.is_emergency) setIsEmergency(true);

      if (data.confirmation_urdu) {
        void playNaturalUrduTts(data.confirmation_urdu);
      } else if (data.retry_message_urdu) {
        void playNaturalUrduTts(data.retry_message_urdu);
      }
    } catch (err) {
      setVisionError(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setVisionLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function submitManualVital(e: React.FormEvent) {
    e.preventDefault();
    if (manualSaving) return;
    primeSafariAudio();
    setManualSaving(true);
    setVisionError(null);
    setVisionResult(null);
    setPreviewUrl(null);

    try {
      const payload =
        manualType === "bp"
          ? {
              patientId: patient?.id ?? patientIdentifier,
              type: "bp" as const,
              systolic: manualSys,
              diastolic: manualDia,
              source: "manual" as const,
            }
          : {
              patientId: patient?.id ?? patientIdentifier,
              type: "sugar" as const,
              sugar_mg_dl: manualSugar,
              source: "manual" as const,
            };

      const res = await fetch("/api/vitals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonSafe<VisionResponse>(res);
      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.error ||
            (isUrdu
              ? "ریڈنگ محفوظ نہیں ہو سکی، درست نمبر درج کریں۔"
              : "Could not save reading. Check the numbers and try again.")
        );
      }

      setVisionResult(data);
      if (data.triage?.risk_level) setRisk(data.triage.risk_level);
      if (data.triage?.is_emergency) setIsEmergency(true);
      setManualSys("");
      setManualDia("");
      setManualSugar("");

      if (data.confirmation_urdu) {
        void playNaturalUrduTts(data.confirmation_urdu);
      }
    } catch (err) {
      setVisionError(
        err instanceof Error ? err.message : "Failed saving reading"
      );
    } finally {
      setManualSaving(false);
    }
  }

  async function toggleMed(
    medId: string,
    medName: string,
    slot: "subah" | "dopahar" | "raat",
    forcedTaken?: boolean
  ) {
    if (!patient || togglingMedId) return;
    if (typeof navigator !== "undefined") navigator.vibrate?.(12);
    const prevTaken = Boolean(medTakenMap[medId]);
    const nextTaken = forcedTaken ?? !prevTaken;
    setTogglingMedId(medId);
    setMedTakenMap((prev) => ({ ...prev, [medId]: nextTaken }));

    try {
      await fetch("/api/meds/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          medId,
          medName,
          slot,
          taken: nextTaken,
        }),
      });

      if (forcedTaken === undefined) {
        setUndoToast({ medId, medName, slot, prevTaken });
        setTimeout(() => {
          setUndoToast((cur) => (cur?.medId === medId ? null : cur));
        }, 4500);
      } else {
        setUndoToast(null);
      }
    } catch {
      setMedTakenMap((prev) => ({ ...prev, [medId]: prevTaken }));
    } finally {
      setTogglingMedId(null);
    }
  }

  const meds = patient?.medications_json ?? [];
  const totalMedsCount = meds.length;
  const takenMedsCount = meds.filter((m) => Boolean(medTakenMap[m.id])).length;
  const medsPct =
    totalMedsCount > 0 ? Math.round((takenMedsCount / totalMedsCount) * 100) : 0;

  const currentSlot = useMemo(() => getCurrentTimeSlot(), []);
  const pendingCurrentSlotMeds = meds.filter(
    (m) => m.slot === currentSlot && !medTakenMap[m.id]
  );

  const sc = SCALE_CLASSES[textScale];

  const orbState: OrbState = voiceLoading
    ? "thinking"
    : isRecording
      ? "listening"
      : ttsState === "playing"
        ? "speaking"
        : "idle";

  const localizedReply =
    lang === "ur"
      ? voiceResult?.checkin?.agent_reply_urdu
      : lang === "roman"
        ? voiceResult?.checkin?.agent_reply_roman ||
          voiceResult?.checkin?.agent_reply_urdu
        : voiceResult?.checkin?.agent_reply_en ||
          voiceResult?.checkin?.agent_reply_urdu;

  const localizedVisionMsg = visionResult?.needs_retry
    ? lang === "ur"
      ? visionResult.retry_message_urdu
      : lang === "roman"
        ? visionResult.retry_message_roman
        : visionResult.retry_message_en
    : lang === "ur"
      ? visionResult?.confirmation_urdu
      : lang === "roman"
        ? visionResult?.confirmation_roman
        : visionResult?.confirmation_en;

  const slotTitles: Record<"subah" | "dopahar" | "raat", string> = {
    subah: t.patient.slotSubah,
    dopahar: t.patient.slotDopahar,
    raat: t.patient.slotRaat,
  };

  const isUrdu = lang === "ur";
  const copyFont = isUrdu ? "urdu-copy" : "";

  const quickChips = [
    {
      label: t.patient.quickChips.fine,
      prompt: t.patient.quickChips.finePrompt,
      Icon: Smile,
      urgent: false,
    },
    {
      label: t.patient.quickChips.dizziness,
      prompt: t.patient.quickChips.dizzinessPrompt,
      Icon: AlertTriangle,
      urgent: false,
    },
    {
      label: t.patient.quickChips.missedDose,
      prompt: t.patient.quickChips.missedDosePrompt,
      Icon: Pill,
      urgent: false,
    },
    {
      label: t.patient.quickChips.chestPain,
      prompt: t.patient.quickChips.chestPainPrompt,
      Icon: Heart,
      urgent: true,
    },
  ];

  const statusDot =
    risk === "red"
      ? "bg-rose-600"
      : risk === "amber"
        ? "bg-amber-500"
        : "bg-[#2B6433]";

  if (notFoundError && !loadingInit) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FCFAF8] bg-dot-subtle px-4 py-10 text-[#28030F]" dir="ltr">
        <div className="w-full max-w-sm rounded-[24px] border border-[#EAE3DC] bg-white p-7 text-center shadow-heidi-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1
            className={
              isUrdu
                ? "urdu-display text-2xl text-[#28030F]"
                : "font-editorial text-2xl text-[#28030F]"
            }
          >
            {isUrdu
              ? "خاندانی کوڈ درست نہیں ملا"
              : lang === "roman"
                ? "Family Code Nahi Mila"
                : "Pairing Code Not Found"}
          </h1>
          <p className="text-sm text-[#6F5A60]">{notFoundError}</p>
          <Link
            href="/patient"
            className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#28030F] px-5 text-sm font-semibold text-[#FCFAF8] hover:bg-[#3A0A1A] ${copyFont}`}
          >
            <span>
              {isUrdu
                ? "دوبارہ کوڈ درج کریں"
                : lang === "roman"
                  ? "Dobara Code Darj Karein"
                  : "Enter Another Code"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F2ED] bg-dot-subtle sm:py-6 sm:px-4" dir="ltr">
      {/* Senior-Ergonomic Mobile PWA Sanctuary (MyWisdom + CareLink Inspired) */}
      <div className="mx-auto flex min-h-screen max-w-[440px] flex-col justify-between bg-[#FCFAF8] sm:min-h-[820px] sm:rounded-[32px] sm:border sm:border-[#EAE3DC] sm:shadow-heidi-md overflow-hidden relative">
        <div className="px-5 pt-5 pb-28 space-y-5">
          {/* Isolated Header — Pairing Pill + Language Globe */}
          <header className="flex items-center justify-between gap-2">
            <Link
              href="/patient"
              className="inline-flex items-center gap-2 rounded-full border border-[#EAE3DC] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#6F5A60] shadow-heidi-xs transition hover:border-[#28030F] hover:text-[#28030F]"
            >
              <BotanicalMark size={13} />
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              <span className="font-data tracking-wider text-[#28030F]">
                {patient?.pairing_code || patientIdentifier || "PAIRED"}
              </span>
              <KeyRound className="h-3 w-3 opacity-55" />
            </Link>

            <div className="flex items-center gap-1.5">
              {!isStandalonePwa && (
                <button
                  type="button"
                  onClick={() => void handlePwaInstallClick()}
                  className={`inline-flex items-center gap-1.5 rounded-full border border-[#C4DFC9] bg-[#EAF4EC] px-3 py-1.5 text-[11px] font-semibold text-[#2B6433] shadow-heidi-xs transition hover:bg-[#DCEEE0] cursor-pointer ${copyFont}`}
                >
                  <Download className="h-3 w-3 shrink-0" />
                  <span>{isUrdu ? "ایپ لگائیں" : "Install App"}</span>
                </button>
              )}
              <LanguageDropdown variant="icon" />
            </div>
          </header>

          {/* Standalone Install App Banner */}
          {!isStandalonePwa &&
            !installBannerDismissed &&
            (installPrompt || showIosInstallHint) && (
              <div
                dir={isUrdu ? "rtl" : "ltr"}
                className={`flex items-center justify-between gap-2.5 rounded-2xl border border-[#C4DFC9] bg-[#EAF4EC]/80 px-3.5 py-2.5 text-[#28030F] ${
                  isUrdu ? "text-right" : "text-left"
                }`}
              >
                <p className={`min-w-0 flex-1 text-xs font-medium ${copyFont}`}>
                  {installPrompt
                    ? isUrdu
                      ? "فون کی ہوم اسکرین پر ایپ لگائیں"
                      : lang === "roman"
                        ? "Phone mein App install karein"
                        : "Install SehatSaathi App"
                    : isUrdu
                      ? "آئی فون ہوم اسکرین پر ایپ شامل کریں"
                      : lang === "roman"
                        ? "iPhone Home Screen par app lagayein"
                        : "Add SehatSaathi to iPhone Home Screen"}
                </p>
                <div dir="ltr" className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handlePwaInstallClick()}
                    className={`inline-flex items-center gap-1 rounded-xl bg-[#28030F] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#3A0A1A] cursor-pointer ${copyFont}`}
                  >
                    <Download className="h-3 w-3" />
                    <span>{isUrdu ? "انسٹال" : "Install"}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss install hint"
                    onClick={dismissInstallBanner}
                    className="rounded-lg p-1 text-[#6F5A60] hover:bg-black/5 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

          {/* Warm Greeting (ALWAYS Left-Aligned) + A / A+ / A++ Display Size Toggle */}
          <section className="flex items-end justify-between gap-3 pt-1">
            <div dir="ltr" className="min-w-0 flex-1 text-left">
              <p
                dir="ltr"
                className={`text-left text-sm font-medium text-[#2B6433] ${copyFont}`}
              >
                {t.patient.greetingPrefix}
              </p>
              <h1
                dir="ltr"
                className={`mt-0.5 text-left tracking-tight text-[#28030F] truncate ${displayFontClass(
                  patient?.name,
                  false
                )} ${sc.greetingName}`}
              >
                {loadingInit ? "..." : patient?.name ?? "..."}
              </h1>
            </div>

            <div
              aria-label={t.patient.textSizeLabel}
              className="inline-flex shrink-0 items-center rounded-xl border border-[#EAE3DC] bg-white p-0.5 shadow-heidi-xs"
            >
              {(
                [
                  { id: "sm", label: "A" },
                  { id: "md", label: "A+" },
                  { id: "lg", label: "A++" },
                ] as { id: TextScale; label: string }[]
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setTextScale(mode.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    textScale === mode.id
                      ? "bg-[#28030F] text-white"
                      : "text-[#6F5A60] hover:text-[#28030F]"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </section>

          {/* CRITICAL EMERGENCY 1122 RED-LINE TAKEOVER */}
          {isEmergency && (
            <section className="rounded-2xl border border-rose-300 bg-rose-700 p-5 text-white space-y-3 text-left shadow-heidi-sm">
              <div className="flex items-center gap-2.5">
                <AlertOctagon className="h-6 w-6 shrink-0" />
                <h2 className={`text-base font-bold leading-snug ${copyFont}`}>
                  {t.emergency.title}
                </h2>
              </div>
              <p className={`text-xs leading-relaxed text-rose-100 ${copyFont}`}>
                {t.emergency.subtitle}
              </p>
              <div className="grid gap-2 pt-1">
                <a
                  href="tel:1122"
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-rose-800 ${copyFont}`}
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>{t.emergency.call1122}</span>
                </a>
                <a
                  href={`tel:${patient?.caregiver_phone ?? "+923001234567"}`}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/40 bg-rose-800/70 px-4 py-2.5 text-sm font-semibold text-white ${copyFont}`}
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>{t.emergency.callCaregiver}</span>
                </a>
              </div>
            </section>
          )}

          {/* Contextual Next-Pill Prompt Strip */}
          {activeTab === "talk" &&
            pendingCurrentSlotMeds.length > 0 &&
            !isEmergency && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAE3DC] bg-white px-4 py-3 text-left shadow-heidi-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F2ED] text-[#28030F]">
                    <Pill className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-[10px] font-semibold uppercase tracking-wider text-[#6F5A60] ${copyFont}`}
                    >
                      {slotTitles[currentSlot]}
                    </p>
                    <p className={`truncate font-semibold text-[#28030F] ${sc.body}`}>
                      {pendingCurrentSlotMeds[0].name} (
                      {pendingCurrentSlotMeds[0].dosage})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void toggleMed(
                      pendingCurrentSlotMeds[0].id,
                      pendingCurrentSlotMeds[0].name,
                      pendingCurrentSlotMeds[0].slot
                    )
                  }
                  className={`shrink-0 rounded-xl bg-[#28030F] px-3.5 py-2 text-xs font-semibold text-[#FCFAF8] hover:bg-[#3e0b1b] cursor-pointer ${copyFont}`}
                >
                  {t.patient.medMarkTaken}
                </button>
              </div>
            )}

          {/* TAB 1: OPEN CALM VOICE SANCTUARY */}
          {activeTab === "talk" && (
            <section className="space-y-5 text-center">
              <div className="py-5 space-y-4">
                <VoiceOrb
                  state={orbState}
                  audioLevel={audioLevel}
                  seconds={recordSeconds}
                  disabled={voiceLoading}
                  onClick={() => void handleOrbClick()}
                />

                <p className={`font-semibold text-[#28030F] ${copyFont} ${sc.heading}`}>
                  {voiceLoading
                    ? t.patient.thinking
                    : isRecording
                      ? t.patient.tapToStop
                      : t.patient.tapToSpeak}
                </p>

                {voiceError && (
                  <p className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-800">
                    {voiceError}
                  </p>
                )}

                {localizedReply && (
                  <div
                    dir={
                      hasArabicScript(localizedReply) || isUrdu ? "rtl" : "ltr"
                    }
                    className={`mt-3 rounded-2xl border border-[#EAE3DC] bg-white p-4 shadow-heidi-xs space-y-3 ${
                      hasArabicScript(localizedReply) || isUrdu
                        ? "text-right"
                        : "text-left"
                    }`}
                  >
                    <p
                      className={`font-medium leading-relaxed text-[#28030F] ${
                        hasArabicScript(localizedReply) ? "urdu-copy" : ""
                      } ${sc.reply}`}
                    >
                      {localizedReply}
                    </p>
                    {lastSpokenUrdu && (
                      <div className={isUrdu ? "flex justify-start" : ""}>
                        <button
                          type="button"
                          disabled={ttsState === "loading"}
                          onClick={() => void playNaturalUrduTts(lastSpokenUrdu)}
                          className={`inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-4 py-1.5 text-xs font-semibold text-[#28030F] hover:bg-[#F6F2ED] cursor-pointer ${copyFont}`}
                        >
                          {ttsState === "loading" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5 text-[#28030F]" />
                          )}
                          <span>
                            {ttsState === "loading"
                              ? isUrdu
                                ? "آواز تیار ہو رہی ہے..."
                                : lang === "roman"
                                  ? "Awaaz tayyar ho rahi hai..."
                                  : "Preparing voice..."
                              : t.patient.playReply}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 4 Unified Minimal Quick Check Tiles */}
              <div className="grid grid-cols-2 gap-2.5">
                {quickChips.map((chip) => {
                  const Icon = chip.Icon;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      dir={isUrdu ? "rtl" : "ltr"}
                      disabled={voiceLoading}
                      onClick={() => void submitVoiceText(chip.prompt)}
                      className={`flex min-h-[92px] flex-col justify-between rounded-2xl border p-3.5 transition active:scale-[0.98] disabled:opacity-50 cursor-pointer shadow-heidi-xs ${
                        isUrdu ? "text-right" : "text-left"
                      } ${
                        chip.urgent
                          ? "border-rose-200 bg-white hover:border-rose-400"
                          : "border-[#EAE3DC] bg-white hover:border-[#28030F]"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                            chip.urgent
                              ? "bg-rose-50 text-rose-700"
                              : "bg-[#F6F2ED] text-[#28030F]"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        {chip.urgent && (
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                        )}
                      </div>
                      <span
                        className={`mt-2 block w-full font-semibold leading-snug text-[#28030F] ${
                          isUrdu ? "text-right" : "text-left"
                        } ${copyFont} ${sc.body}`}
                      >
                        {chip.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Discreet Keyboard Toggle */}
              {!showTextBox ? (
                <button
                  type="button"
                  onClick={() => setShowTextBox(true)}
                  className={`text-xs font-medium text-[#6F5A60] underline underline-offset-4 hover:text-[#28030F] cursor-pointer ${copyFont}`}
                >
                  {t.patient.textFallbackPlaceholder}
                </button>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={transcriptInput}
                    onChange={(e) => setTranscriptInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void submitVoiceText(transcriptInput);
                    }}
                    placeholder={t.patient.textFallbackPlaceholder}
                    className={`min-h-12 w-full rounded-xl border border-[#EAE3DC] bg-white px-4 text-sm font-medium text-[#28030F] focus:border-[#28030F] focus:outline-none ${copyFont}`}
                  />
                  <button
                    type="button"
                    disabled={voiceLoading || !transcriptInput.trim()}
                    onClick={() => void submitVoiceText(transcriptInput)}
                    className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-xl bg-[#28030F] text-[#FBF582] disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              )}
            </section>
          )}

          {/* TAB 2: MACHINE VISION SCANNER (Reticle Viewfinder Stage) */}
          {activeTab === "scan" && (
            <section
              className={`rounded-[24px] border border-[#EAE3DC] bg-white space-y-5 text-left shadow-heidi-xs ${sc.pad}`}
            >
              <div
                dir={isUrdu ? "rtl" : "ltr"}
                className={isUrdu ? "text-right" : "text-left"}
              >
                <h2
                  className={`font-semibold text-[#28030F] ${
                    isUrdu ? "urdu-display" : "font-editorial"
                  } ${sc.heading}`}
                >
                  {t.patient.scanTitle}
                </h2>
                <p className={`mt-1 text-[#6F5A60] ${copyFont} ${sc.body}`}>
                  {t.patient.scanSubtitle}
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => void handlePhotoSelected(e.target.files?.[0])}
              />

              {/* Reticle Corner Viewfinder Frame */}
              <button
                type="button"
                disabled={visionLoading}
                onClick={() => fileInputRef.current?.click()}
                className="relative flex min-h-48 w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-[#EAE3DC] bg-[#F6F2ED]/70 p-6 text-center transition hover:bg-[#F6F2ED] cursor-pointer disabled:opacity-60"
              >
                {/* Reticle Corners */}
                <span className="pointer-events-none absolute top-3 left-3 h-4 w-4 rounded-tl-md border-t-2 border-l-2 border-[#2B6433]" />
                <span className="pointer-events-none absolute top-3 right-3 h-4 w-4 rounded-tr-md border-t-2 border-r-2 border-[#2B6433]" />
                <span className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 rounded-bl-md border-b-2 border-l-2 border-[#2B6433]" />
                <span className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 rounded-br-md border-b-2 border-r-2 border-[#2B6433]" />

                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Device screen"
                    className="max-h-44 w-full rounded-xl object-contain"
                  />
                ) : (
                  <>
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#28030F] text-[#FBF582] shadow-heidi-xs">
                      {visionLoading ? (
                        <Loader2 className="h-7 w-7 animate-spin" />
                      ) : (
                        <Camera className="h-7 w-7" />
                      )}
                    </div>
                    <span className={`font-semibold text-[#28030F] ${copyFont} ${sc.medName}`}>
                      {visionLoading
                        ? t.patient.readingPhoto
                        : t.patient.scanButton}
                    </span>
                  </>
                )}
              </button>

              {visionLoading && previewUrl && (
                <div className={`flex items-center justify-center gap-2 text-sm font-semibold text-[#28030F] ${copyFont}`}>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.patient.readingPhoto}</span>
                </div>
              )}

              {visionError && (
                <div className="rounded-xl bg-rose-50 p-4 text-sm font-semibold text-rose-800">
                  {visionError}
                </div>
              )}

              {visionResult?.needs_retry && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-1.5">
                  <div className={`flex items-center gap-2 text-sm font-semibold text-amber-950 ${copyFont}`}>
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                    <span>{t.patient.retakePhoto}</span>
                  </div>
                  <p
                    className={`font-medium text-amber-900 ${
                      hasArabicScript(localizedVisionMsg) ? "urdu-copy" : ""
                    } ${sc.body}`}
                  >
                    {localizedVisionMsg}
                  </p>
                </div>
              )}

              {visionResult?.ok && visionResult.vital && (
                <div className="rounded-2xl border border-[#C4DFC9] bg-[#EAF4EC]/80 p-5 space-y-3">
                  <div className={`flex items-center gap-2 text-xs font-semibold text-[#2B6433] ${copyFont}`}>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{localizedVisionMsg}</span>
                  </div>
                  <p className="font-data text-4xl font-bold text-[#28030F]">
                    {visionResult.vital.type === "bp"
                      ? `${visionResult.vital.systolic}/${visionResult.vital.diastolic} mmHg`
                      : `${visionResult.vital.sugar_mg_dl} mg/dL`}
                  </p>

                  <button
                    type="button"
                    onClick={() => setActiveTab("talk")}
                    className={`inline-flex items-center gap-1.5 rounded-xl bg-[#28030F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3A0A1A] cursor-pointer ${copyFont}`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#FBF582]" />
                    <span>{t.patient.tabTalk}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Manual BP / Blood Sugar Entry Card */}
              <form
                onSubmit={(e) => void submitManualVital(e)}
                dir={isUrdu ? "rtl" : "ltr"}
                className={`rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-3.5 ${
                  isUrdu ? "text-right" : "text-left"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={`text-xs font-semibold text-[#28030F] ${copyFont}`}>
                    {isUrdu
                      ? "یا خود نمبر درج کریں"
                      : lang === "roman"
                        ? "Ya khud number darj karein"
                        : "Or enter reading manually"}
                  </p>
                  <div
                    dir="ltr"
                    className="inline-flex rounded-xl border border-[#EAE3DC] bg-white p-0.5 text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setManualType("bp");
                        setVisionError(null);
                      }}
                      className={`rounded-lg px-3 py-1 transition cursor-pointer ${
                        manualType === "bp"
                          ? "bg-[#28030F] text-white"
                          : "text-[#6F5A60] hover:text-[#28030F]"
                      }`}
                    >
                      {isUrdu ? "بلڈ پریشر" : "BP"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualType("sugar");
                        setVisionError(null);
                      }}
                      className={`rounded-lg px-3 py-1 transition cursor-pointer ${
                        manualType === "sugar"
                          ? "bg-[#28030F] text-white"
                          : "text-[#6F5A60] hover:text-[#28030F]"
                      }`}
                    >
                      {isUrdu ? "شوگر" : "Sugar"}
                    </button>
                  </div>
                </div>

                {manualType === "bp" ? (
                  <div dir="ltr" className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={`mb-1 block text-[11px] font-medium text-[#6F5A60] ${copyFont}`}>
                        {isUrdu ? "اوپر والا (Systolic)" : "Systolic (top)"}
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={50}
                        max={280}
                        placeholder="130"
                        value={manualSys}
                        onChange={(e) => setManualSys(e.target.value)}
                        className="font-data h-12 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-center text-lg font-semibold text-[#28030F] outline-none focus:border-[#28030F]"
                      />
                    </div>
                    <div>
                      <label className={`mb-1 block text-[11px] font-medium text-[#6F5A60] ${copyFont}`}>
                        {isUrdu ? "نیچے والا (Diastolic)" : "Diastolic (bottom)"}
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={30}
                        max={180}
                        placeholder="82"
                        value={manualDia}
                        onChange={(e) => setManualDia(e.target.value)}
                        className="font-data h-12 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-center text-lg font-semibold text-[#28030F] outline-none focus:border-[#28030F]"
                      />
                    </div>
                  </div>
                ) : (
                  <div dir="ltr">
                    <label className={`mb-1 block text-[11px] font-medium text-[#6F5A60] ${copyFont}`}>
                      {isUrdu ? "بلڈ شوگر (mg/dL)" : "Blood Sugar (mg/dL)"}
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={20}
                      max={900}
                      placeholder="145"
                      value={manualSugar}
                      onChange={(e) => setManualSugar(e.target.value)}
                      className="font-data h-12 w-full rounded-xl border border-[#EAE3DC] bg-white px-3 text-center text-lg font-semibold text-[#28030F] outline-none focus:border-[#28030F]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    manualSaving ||
                    (manualType === "bp"
                      ? !manualSys.trim() || !manualDia.trim()
                      : !manualSugar.trim())
                  }
                  className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#28030F] text-xs font-semibold text-[#FCFAF8] transition hover:bg-[#3A0A1A] disabled:opacity-45 cursor-pointer ${copyFont}`}
                >
                  {manualSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Heart className="h-4 w-4 text-[#FBF582]" />
                  )}
                  <span>
                    {manualSaving
                      ? isUrdu
                        ? "محفوظ ہو رہا ہے..."
                        : "Saving..."
                      : isUrdu
                        ? "ریڈنگ محفوظ کریں"
                        : lang === "roman"
                          ? "Reading Save Karein"
                          : "Save Reading"}
                  </span>
                </button>
              </form>
            </section>
          )}

          {/* TAB 3: MEDICINES (CareLink Daily Progress + Slot Filter Pills + Check Rings) */}
          {activeTab === "meds" && (
            <section
              dir={isUrdu ? "rtl" : "ltr"}
              className={`space-y-4 ${isUrdu ? "text-right" : "text-left"}`}
            >
              <div>
                <h2
                  className={`font-semibold text-[#28030F] ${
                    isUrdu ? "urdu-display" : "font-editorial"
                  } ${sc.heading}`}
                >
                  {t.patient.medsTitle}
                </h2>
                <p className={`text-[#6F5A60] ${copyFont} ${sc.body}`}>
                  {t.patient.medsSubtitle}
                </p>
              </div>

              {totalMedsCount > 0 && (
                <div className="rounded-2xl border border-[#EAE3DC] bg-white p-4 space-y-2.5 shadow-heidi-xs">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className={`text-[#6F5A60] ${copyFont}`}>
                      {isUrdu
                        ? "آج کی خوراکیں مکمل"
                        : lang === "roman"
                          ? "Aaj ki khurakein mukammal"
                          : "Today's Doses Taken"}
                    </span>
                    <span className="font-data font-bold text-[#28030F]">
                      {takenMedsCount} / {totalMedsCount}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-striped-track border border-[#EAE3DC]">
                    <div
                      className="h-full rounded-full bg-[#28030F] transition-all duration-500"
                      style={{ width: `${medsPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* CareLink Horizontal Slot Filter Pills */}
              <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[#EAE3DC] bg-white p-1 shadow-heidi-xs">
                {(
                  [
                    { id: "all", label: isUrdu ? "تمام" : "All" },
                    { id: "subah", label: t.patient.slotSubah },
                    { id: "dopahar", label: t.patient.slotDopahar },
                    { id: "raat", label: t.patient.slotRaat },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setMedSlotFilter(pill.id)}
                    className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${copyFont} ${
                      medSlotFilter === pill.id
                        ? "bg-[#28030F] text-[#FCFAF8]"
                        : "text-[#6F5A60] hover:text-[#28030F]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {(["subah", "dopahar", "raat"] as const)
                .filter((slot) => medSlotFilter === "all" || medSlotFilter === slot)
                .map((slot) => {
                  const slotMeds = meds.filter((m) => m.slot === slot);
                  if (slotMeds.length === 0) return null;
                  return (
                    <div key={slot} className="space-y-2">
                      <h3
                        className={`px-1 text-xs font-semibold uppercase tracking-wider text-[#6F5A60] ${copyFont}`}
                      >
                        {slotTitles[slot]}
                      </h3>
                      {slotMeds.map((med) => {
                        const taken = Boolean(medTakenMap[med.id]);
                        return (
                          <button
                            key={med.id}
                            type="button"
                            disabled={togglingMedId === med.id}
                            onClick={() =>
                              void toggleMed(med.id, med.name, med.slot)
                            }
                            className={`flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition cursor-pointer shadow-heidi-xs ${
                              taken
                                ? "border-[#28030F]/30 bg-[#F6F2ED]/60 text-[#28030F]"
                                : "border-[#EAE3DC] bg-white text-[#28030F] hover:border-[#D5CCC3]"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                  taken
                                    ? "bg-[#28030F] text-white"
                                    : "border-2 border-[#D5CCC3] bg-[#FCFAF8] text-[#9E8B90]"
                                }`}
                              >
                                {taken ? (
                                  <CheckCircle2 className="h-5 w-5" />
                                ) : (
                                  <Circle className="h-4 w-4" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className={`truncate font-semibold ${sc.medName}`}>
                                  {med.name}
                                </p>
                                <p className="font-data text-xs text-[#6F5A60]">
                                  {med.dosage} · {med.time_label}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold ${copyFont} ${
                                taken
                                  ? "bg-[#28030F] text-white"
                                  : "bg-[#F6F2ED] text-[#28030F]"
                              }`}
                            >
                              {taken ? t.patient.medTaken : t.patient.medMarkTaken}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
            </section>
          )}

          {/* TAB 4: SOS / FAMILY (MyWisdom Side-by-Side 50/50 Safety Actions) */}
          {activeTab === "help" && (
            <section
              dir={isUrdu ? "rtl" : "ltr"}
              className={`rounded-[24px] border border-[#EAE3DC] bg-white space-y-5 shadow-heidi-xs ${
                isUrdu ? "text-right" : "text-left"
              } ${sc.pad}`}
            >
              <div>
                <h2
                  className={`font-semibold text-[#28030F] ${
                    isUrdu ? "urdu-display" : "font-editorial"
                  } ${sc.heading}`}
                >
                  {t.patient.helpTitle}
                </h2>
                <p className={`mt-1 text-[#6F5A60] ${copyFont} ${sc.body}`}>
                  {t.patient.helpSubtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <a
                  href={`tel:${patient?.caregiver_phone ?? "+923001234567"}`}
                  className="flex min-h-[116px] flex-col justify-between rounded-2xl bg-[#28030F] p-4 text-white shadow-heidi-xs transition hover:bg-[#3A0A1A]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#FBF582]">
                    <PhoneCall className="h-5 w-5" />
                  </span>
                  <div>
                    <p className={`font-semibold leading-snug ${copyFont} ${sc.body}`}>
                      {t.patient.callFamily}
                    </p>
                    <p className="font-data mt-0.5 truncate text-[11px] text-white/75">
                      {patient?.caregiver_name || "Family"}
                    </p>
                  </div>
                </a>

                <a
                  href="tel:1122"
                  className="flex min-h-[116px] flex-col justify-between rounded-2xl bg-rose-700 p-4 text-white shadow-heidi-xs transition hover:bg-rose-800"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white">
                    <AlertOctagon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className={`font-semibold leading-snug ${copyFont} ${sc.body}`}>
                      {t.patient.callEmergency1122}
                    </p>
                    <p className="font-data mt-0.5 text-[11px] text-rose-100">
                      Rescue 1122 Pakistan
                    </p>
                  </div>
                </a>
              </div>

              <p className={`rounded-2xl border border-[#EAE3DC] bg-[#F6F2ED]/70 p-4 text-xs leading-relaxed text-[#6F5A60] ${copyFont}`}>
                {t.emergency.disclaimer}
              </p>
            </section>
          )}
        </div>

        {/* Floating Undo Toast above Thumb Dock */}
        {undoToast && (
          <div className="fixed bottom-22 inset-x-0 z-40 mx-auto max-w-[400px] px-4">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#28030F] px-4 py-3 text-xs font-semibold text-white shadow-xl">
              <span className="truncate">{undoToast.medName}</span>
              <button
                type="button"
                onClick={() =>
                  void toggleMed(
                    undoToast.medId,
                    undoToast.medName,
                    undoToast.slot,
                    undoToast.prevTaken
                  )
                }
                className={`inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1 text-xs font-bold text-[#FBF582] hover:bg-white/25 cursor-pointer ${copyFont}`}
              >
                <Undo2 className="h-3 w-3" />
                <span>
                  {isUrdu
                    ? "واپس کریں"
                    : lang === "roman"
                      ? "Wapas karein"
                      : "Undo"}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Sleek Frosted iOS-Style Thumb Dock (Zero Heavy Maroon Boxes) */}
        <nav
          aria-label="Patient App Tabs"
          className="fixed bottom-0 inset-x-0 z-30 mx-auto max-w-[440px] border-t border-[#EAE3DC] bg-white/95 backdrop-blur-md sm:absolute"
        >
          <div className="grid grid-cols-4 gap-1 px-2.5 py-2">
            {[
              { id: "talk" as const, label: t.patient.tabTalk, Icon: Mic },
              { id: "scan" as const, label: t.patient.tabScan, Icon: Camera },
              { id: "meds" as const, label: t.patient.tabMeds, Icon: Pill },
              {
                id: "help" as const,
                label: t.patient.tabHelp,
                Icon: HeartHandshake,
              },
            ].map((tab) => {
              const Icon = tab.Icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs transition cursor-pointer ${
                    active
                      ? "bg-[#F6F2ED] font-semibold text-[#28030F]"
                      : "font-medium text-[#8A757B] hover:text-[#28030F]"
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${active ? "text-[#28030F]" : ""}`}
                    strokeWidth={active ? 2.2 : 1.75}
                  />
                  <span className={copyFont}>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
        {/* iOS Safari / Mobile Add-to-Home-Screen Install Sheet */}
        {iosGuideOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#28030F]/35 p-4 backdrop-blur-xs sm:items-center"
            onClick={() => setIosGuideOpen(false)}
          >
            <div
              dir={isUrdu ? "rtl" : "ltr"}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm rounded-[24px] border border-[#EAE3DC] bg-white p-6 shadow-heidi-md space-y-4 ${
                isUrdu ? "text-right" : "text-left"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3
                    className={`text-lg font-semibold text-[#28030F] ${
                      isUrdu ? "urdu-display" : "font-editorial"
                    }`}
                  >
                    {isUrdu
                      ? "آئی فون ہوم اسکرین پر ایپ لگائیں"
                      : lang === "roman"
                        ? "iPhone par App install karein"
                        : "Install on iPhone Home Screen"}
                  </h3>
                  <p className={`mt-1 text-xs text-[#6F5A60] ${copyFont}`}>
                    {isUrdu
                      ? "Safari میں یہ دو آسان قدم مکمل کریں:"
                      : lang === "roman"
                        ? "Safari mein yeh 2 aasaan steps karein:"
                        : "Follow these 2 quick steps in Safari:"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIosGuideOpen(false)}
                  className="rounded-lg p-1 text-[#6F5A60] hover:bg-[#F6F2ED] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-start gap-3 rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] p-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#28030F] text-[#FBF582]">
                    <Share className="h-4 w-4" />
                  </span>
                  <div className="text-xs leading-relaxed text-[#28030F]">
                    <p className={`font-semibold ${copyFont}`}>
                      {isUrdu
                        ? "1. نیچے Share آئیکن دبائیں"
                        : lang === "roman"
                          ? "1. Neeche Share icon dabayein"
                          : "1. Tap the Share button in Safari"}
                    </p>
                    <p className={`text-[#6F5A60] ${copyFont}`}>
                      {isUrdu
                        ? "Safari کے نیچے یا اوپر تیر والے Share بٹن پر کلک کریں"
                        : "Look for the square with an upward arrow in the Safari toolbar."}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-[#EAE3DC] bg-[#FCFAF8] p-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#2B6433]">
                    <Download className="h-4 w-4" />
                  </span>
                  <div className="text-xs leading-relaxed text-[#28030F]">
                    <p className={`font-semibold ${copyFont}`}>
                      {isUrdu
                        ? "2. 'Add to Home Screen' منتخب کریں"
                        : lang === "roman"
                          ? "2. 'Add to Home Screen' chunein"
                          : "2. Scroll and tap 'Add to Home Screen'"}
                    </p>
                    <p className={`text-[#6F5A60] ${copyFont}`}>
                      {isUrdu
                        ? "اس کے بعد اوپر دائیں جانب 'Add' دبائیں — ایپ فون پر لگ جائے گی"
                        : "Then tap Add in the top corner to save SehatSaathi as a standalone app."}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className={`h-11 w-full rounded-xl bg-[#28030F] text-xs font-semibold text-white hover:bg-[#3A0A1A] cursor-pointer ${copyFont}`}
              >
                {isUrdu ? "سمجھ آ گیا" : lang === "roman" ? "Samajh aa gaya" : "Got it"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
