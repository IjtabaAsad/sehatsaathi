"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Printer, ShieldCheck } from "lucide-react";
import { MarketingNav } from "@/components/MarketingNav";
import { SimpleClinicalMarkdown } from "@/components/SimpleClinicalMarkdown";
import type { ClinicalStats } from "@/lib/clinical";
import type { AlertRecord, Patient } from "@/lib/types";

interface SharedBriefPayload {
  ok: boolean;
  error?: string;
  alert: AlertRecord;
  patient: Patient;
  stats: ClinicalStats;
}

function SharedBriefContent() {
  const params = useParams<{ token: string }>();
  const [data, setData] = useState<SharedBriefPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(
          `/api/brief/${encodeURIComponent(params.token)}`
        );
        const payload = (await res.json()) as SharedBriefPayload;
        if (!res.ok || !payload.ok) {
          throw new Error(payload.error || "Brief not found");
        }
        setData(payload);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed loading brief");
      }
    }
    if (params.token) void load();
  }, [params.token]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-12">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-12 text-center text-[#755760]">
        Loading shared clinical dossier...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 space-y-4">
      <div className="no-print flex justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#28030F] px-4 py-2 text-xs font-medium text-[#FCFAF8] hover:bg-[#3A0A1A] cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5 text-[#FBF582]" />
          <span>Print / Save PDF</span>
        </button>
      </div>

      <article className="print-sheet rounded-2xl border border-[#EAE3DC] bg-white p-6 sm:p-10 space-y-6 shadow-heidi-xs">
        <header className="border-b border-[#EAE3DC] pb-5 space-y-2" dir="ltr">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6F5A60]">
            SehatSaathi · Shared Clinical Consultation Summary
          </p>
          <h1 className="font-editorial text-3xl text-[#28030F]">
            {data.patient.name}
          </h1>
          <p className="font-data text-xs text-[#6F5A60]">
            Age {data.patient.age} · {data.patient.conditions.join(" · ")} · Family Caregiver:{" "}
            {data.patient.caregiver_name} ({data.patient.caregiver_phone})
          </p>
        </header>

        {data.alert.doctor_brief_md ? (
          <SimpleClinicalMarkdown content={data.alert.doctor_brief_md} />
        ) : (
          <p className="rounded-r-xl border border-[#EAE3DC] border-l-[3px] border-l-[#28030F] bg-[#FCFAF8] p-4 text-sm text-[#28030F]" dir="ltr">
            {data.alert.reason}
          </p>
        )}

        <footer className="flex items-start gap-2.5 border-t border-[#EAE3DC] pt-4 text-xs text-[#6F5A60]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2B6433]" />
          <p>
            Monitoring & early trend-triage support only — not a medical
            diagnosis or prescription.
          </p>
        </footer>
      </article>
    </div>
  );
}

export default function SharedDoctorBriefPage() {
  return (
    <div className="min-h-screen bg-[#F9F4F1]">
      <MarketingNav />
      <Suspense
        fallback={
          <div className="mx-auto max-w-3xl px-5 py-12 text-center text-[#755760]">
            Loading shared clinical dossier...
          </div>
        }
      >
        <SharedBriefContent />
      </Suspense>
    </div>
  );
}
