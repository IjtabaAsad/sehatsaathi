"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  Printer,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { BotanicalMark } from "@/components/BotanicalMark";
import { LanguageDropdown } from "@/components/LanguageDropdown";
import { SimpleClinicalMarkdown } from "@/components/SimpleClinicalMarkdown";
import type { ClinicalStats } from "@/lib/clinical";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { displayFontClass, hasArabicScript } from "@/lib/i18n/textStyle";
import type { Patient, RiskLevel } from "@/lib/types";

interface BriefDashboardData {
  ok: boolean;
  error?: string;
  patient: Patient;
  current_risk: RiskLevel;
  latest_triage_reason: string;
  latest_triage_reason_ur?: string;
  latest_triage_reason_roman?: string;
  latest_doctor_brief_md: string | null;
  share_token: string | null;
  stats: ClinicalStats;
}

function DoctorBriefContent() {
  const searchParams = useSearchParams();
  const patientId = searchParams.get("patientId") ?? undefined;
  const { lang, t } = useLanguage();

  const [data, setData] = useState<BriefDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBriefData = useCallback(async () => {
    try {
      const qs = patientId
        ? `?patientId=${encodeURIComponent(patientId)}`
        : "";
      const res = await fetch(`/api/dashboard${qs}`, { cache: "no-store" });
      const payload = (await res.json()) as BriefDashboardData;
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || "Failed loading brief data");
      }
      setData(payload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load brief");
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadBriefData();
  }, [loadBriefData]);

  async function handleGenerateBrief() {
    if (!data?.patient?.id || generating) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/agents/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: data.patient.id }),
      });
      const result = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !result.ok) {
        throw new Error(result.error || "Failed generating Doctor Brief");
      }
      await loadBriefData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  function handleCopyShare() {
    if (!data?.share_token || typeof window === "undefined") return;
    const url = `${window.location.origin}/brief/${data.share_token}`;
    void navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const isUrdu = lang === "ur";
  const copyFont = isUrdu ? "urdu-copy" : "";

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#F6F4F1]">
        <div className="mx-auto max-w-[840px] px-4 py-16 text-center text-sm text-[#6F5A60]">
          Loading Doctor Visit Brief...
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#F6F4F1] p-4">
        <div className="mx-auto max-w-[840px] py-10">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
            {error || "Unable to load Doctor Visit Brief."}
          </div>
        </div>
      </div>
    );
  }

  const localizedReason =
    lang === "ur"
      ? data.latest_triage_reason_ur || data.latest_triage_reason
      : lang === "roman"
        ? data.latest_triage_reason_roman || data.latest_triage_reason
        : data.latest_triage_reason;

  const statusDescriptor =
    data.current_risk === "red"
      ? {
          dot: "bg-rose-600",
          label: "Urgent Clinical Review Advised",
          borderLeft: "border-l-rose-600",
        }
      : data.current_risk === "amber"
        ? {
            dot: "bg-amber-500",
            label: "Trend Review Recommended",
            borderLeft: "border-l-amber-500",
          }
        : {
            dot: "bg-[#2B6433]",
            label: "Routine Baseline · Stable",
            borderLeft: "border-l-[#28030F]",
          };

  const reportDate = new Date().toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-[#F6F4F1] text-[#28030F]" dir="ltr">
      {/* Unified Action Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-[#EAE3DC] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[880px] items-center justify-between gap-3 px-4">
          <Link
            href={`/dashboard?patientId=${encodeURIComponent(data.patient.id)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 py-1.5 text-xs font-medium text-[#28030F] transition hover:bg-[#F6F2ED]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className={copyFont}>{t.brief.backToDashboard}</span>
          </Link>

          <div className="flex items-center gap-2">
            {data.share_token && (
              <button
                type="button"
                onClick={handleCopyShare}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs font-medium text-[#28030F] hover:bg-[#F6F2ED] cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {copied ? t.brief.copied : t.brief.copyShareLink}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleGenerateBrief()}
              disabled={generating}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs font-medium text-[#28030F] hover:bg-[#F6F2ED] disabled:opacity-50 cursor-pointer"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{t.brief.refreshBrief}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#28030F] px-3.5 text-xs font-medium text-[#FCFAF8] hover:bg-[#3A0A1A] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t.brief.printPdf}</span>
            </button>

            <LanguageDropdown variant="icon" />
          </div>
        </div>
      </header>

      {/* Printable Clinical Consultation Sheet */}
      <main className="mx-auto max-w-[880px] p-4 space-y-4">
        {error && (
          <div className="no-print rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <article className="print-sheet rounded-2xl border border-[#EAE3DC] bg-white p-6 sm:p-10 shadow-heidi-xs space-y-8">
          {/* Document Masthead */}
          <header className="border-b border-[#EAE3DC] pb-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A757B]">
              <div className="flex items-center gap-2">
                <BotanicalMark size={14} />
                <span>SehatSaathi · Clinical Summary</span>
              </div>
              <span className="font-data normal-case tracking-normal font-medium text-[#6F5A60]">
                {reportDate}
              </span>
            </div>

            <div className="space-y-1">
              <h1
                className={`text-3xl sm:text-4xl text-[#28030F] tracking-tight ${displayFontClass(
                  data.patient.name,
                  false
                )}`}
              >
                {data.patient.name}
              </h1>
              <p className="text-xs text-[#6F5A60]">
                Age {data.patient.age} ·{" "}
                {data.patient.conditions.length > 0
                  ? data.patient.conditions.join(" · ")
                  : "General Elderly Care"}{" "}
                · Caregiver:{" "}
                <span className="font-medium text-[#28030F]">
                  {data.patient.caregiver_name}
                </span>{" "}
                <span className="font-data text-[#6F5A60]">
                  ({data.patient.caregiver_phone})
                </span>
              </p>
            </div>
          </header>

          {/* 4-Column Structured Telemetry Grid */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A757B]">
                {t.brief.avgBp}
              </p>
              <p className="font-data text-xl font-medium text-[#28030F]">
                {data.stats.avgSystolic ?? "—"}/{data.stats.avgDiastolic ?? "—"}
              </p>
              <p className="font-data text-[10px] text-[#6F5A60]">
                Target ≤ {data.patient.target_systolic}/
                {data.patient.target_diastolic} mmHg
              </p>
            </div>

            <div className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A757B]">
                {t.brief.peakBp}
              </p>
              <p className="font-data text-xl font-medium text-[#28030F]">
                {data.stats.peakSystolic ?? "—"}/
                {data.stats.peakDiastolic ?? "—"}
              </p>
              <p className="font-data text-[10px] text-[#6F5A60]">
                14-day maximum mmHg
              </p>
            </div>

            <div className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A757B]">
                {t.brief.avgPeakSugar}
              </p>
              <p className="font-data text-xl font-medium text-[#28030F]">
                {data.stats.avgSugar ?? "—"} / {data.stats.peakSugar ?? "—"}
              </p>
              <p className="font-data text-[10px] text-[#6F5A60]">
                Target ≤ {data.patient.target_sugar_max} mg/dL
              </p>
            </div>

            <div className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] p-4 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A757B]">
                {t.brief.adherence}
              </p>
              <p className="font-data text-xl font-medium text-[#28030F]">
                {data.stats.adherencePct}%
              </p>
              <p className="font-data text-[10px] text-[#6F5A60]">
                {data.stats.medsTakenCount} of {data.stats.checkinCount} check-ins
              </p>
            </div>
          </section>

          {/* Primary Clinical Assessment Callout */}
          <section
            className={`rounded-r-xl border border-[#EAE3DC] border-l-[3px] bg-[#FCFAF8] p-4 space-y-1.5 ${statusDescriptor.borderLeft}`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6F5A60]">
              Interval Assessment
            </p>
            <p
              className={`text-sm leading-relaxed text-[#28030F] ${
                hasArabicScript(localizedReason) ? "urdu-copy" : ""
              }`}
            >
              {localizedReason}
            </p>
          </section>

          {/* AI Generated Consultation Notes OR Structured Regimen Table */}
          {data.latest_doctor_brief_md && (
            <section className="space-y-3">
              <h2 className="border-b border-[#EAE3DC] pb-2 text-xs font-semibold uppercase tracking-wider text-[#6F5A60]">
                Clinical Observations &amp; Trends
              </h2>
              <SimpleClinicalMarkdown content={data.latest_doctor_brief_md} />
            </section>
          )}

          {/* Clean Prescribed Medication Table */}
          <section className="space-y-3">
            <h2 className="border-b border-[#EAE3DC] pb-2 text-xs font-semibold uppercase tracking-wider text-[#6F5A60]">
              Active Home Medication Regimen ({data.patient.medications_json.length})
            </h2>

            {data.patient.medications_json.length === 0 ? (
              <p className="text-xs text-[#6F5A60]">
                No medications currently listed.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#EAE3DC]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EAE3DC] bg-[#FCFAF8] text-[10px] font-semibold uppercase tracking-wider text-[#8A757B]">
                    <tr>
                      <th className="px-4 py-2.5">Medication</th>
                      <th className="px-4 py-2.5">Dosage</th>
                      <th className="px-4 py-2.5">Schedule</th>
                      <th className="px-4 py-2.5">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8E0] bg-white">
                    {data.patient.medications_json.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3 font-medium text-[#28030F]">
                          {m.name}
                        </td>
                        <td className="px-4 py-3 text-[#6F5A60]">
                          {m.dosage}
                        </td>
                        <td className="font-data px-4 py-3 text-[#28030F]">
                          {m.time_label} ({m.slot})
                        </td>
                        <td className="px-4 py-3 text-[#6F5A60]">
                          {m.purpose || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Scope Footer */}
          <footer className="flex items-start gap-2.5 border-t border-[#EAE3DC] pt-5 text-xs text-[#6F5A60]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8A757B]" />
            <p className={copyFont}>{t.emergency.disclaimer}</p>
          </footer>
        </article>
      </main>
    </div>
  );
}

export default function DoctorBriefPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-[#6F5A60]">
          Loading Doctor Visit Brief...
        </div>
      }
    >
      <DoctorBriefContent />
    </Suspense>
  );
}
