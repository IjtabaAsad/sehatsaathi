"use client";

import { Check, FileText, Mic, Pill, ShieldAlert, Smartphone } from "lucide-react";

/**
 * Refined low-density SaaS Bento visuals:
 * crisp layered UI fragments on warm dot-matrix canvases, zero AI pastel pills.
 */

export function VoiceBentoVisual({ isUr }: { isUr: boolean }) {
  return (
    <div className="relative flex h-52 items-center justify-center overflow-hidden rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] bg-dot-subtle px-4">
      {/* Subtle concentric acoustic rings */}
      <svg
        viewBox="0 0 320 160"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="64" cy="80" r="34" stroke="#DCD2C7" strokeWidth="1" />
        <circle cx="64" cy="80" r="58" stroke="#E8DFD6" strokeWidth="1" strokeDasharray="3 3" />
        <circle cx="64" cy="80" r="84" stroke="#EFE7E0" strokeWidth="1" />
      </svg>

      {/* Stacked conversation fragment */}
      <div className="relative z-10 w-full max-w-[330px] space-y-2.5">
        <div className="flex items-center gap-3 rounded-2xl border border-[#EAE3DC] bg-white p-3.5 shadow-heidi-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#28030F] text-[#FBF582]">
            <Mic className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-data text-[10px] font-medium text-[#6F5A60]">
                {isUr ? "اردو صوتی پیغام · 0:06" : "URDU VOICE · 0:06"}
              </span>
              <div className="flex items-center gap-0.5" aria-hidden="true">
                {[7, 13, 17, 10, 15, 8, 12, 9].map((h, idx) => (
                  <span
                    key={idx}
                    className="w-[2px] rounded-full bg-[#28030F]/50"
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
            </div>
            <p
              dir="rtl"
              className="urdu-copy truncate text-right text-sm font-medium text-[#28030F]"
            >
              صبح کی دوائی کھا لی، طبیعت بہتر ہے
            </p>
          </div>
        </div>

        {/* Quiet caregiver log pill below */}
        <div
          dir={isUr ? "rtl" : "ltr"}
          className="ml-auto flex w-fit items-center gap-2 rounded-xl border border-[#EAE3DC] bg-white px-3 py-1.5 shadow-heidi-xs"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#2B6433]" />
          <span className={`text-[11px] font-medium text-[#28030F] ${isUr ? "urdu-copy" : ""}`}>
            {isUr ? "فیملی پورٹل میں محفوظ" : "Saved to Family Timeline"}
          </span>
        </div>
      </div>
    </div>
  );
}

export function VisionBentoVisual() {
  return (
    <div className="relative flex h-52 items-center justify-center overflow-hidden rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] bg-dot-subtle px-4">
      <div className="relative flex w-full max-w-[260px] flex-col items-center justify-center rounded-2xl border border-[#EAE3DC] bg-white px-5 py-5 shadow-heidi-sm">
        {/* Crisp camera viewfinder corners */}
        <span className="absolute top-3 left-3 h-3 w-3 rounded-tl-xs border-t-2 border-l-2 border-[#28030F]/45" />
        <span className="absolute top-3 right-3 h-3 w-3 rounded-tr-xs border-t-2 border-r-2 border-[#28030F]/45" />
        <span className="absolute bottom-3 left-3 h-3 w-3 rounded-bl-xs border-b-2 border-l-2 border-[#28030F]/45" />
        <span className="absolute bottom-3 right-3 h-3 w-3 rounded-br-xs border-b-2 border-r-2 border-[#28030F]/45" />

        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#8A757B]">
          BP Monitor OCR
        </p>
        <p className="font-data mt-1 text-3xl font-medium tracking-tight text-[#28030F]">
          132<span className="text-[#8A757B]">/</span>84
        </p>
        <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#EAE3DC] bg-[#FCFAF8] px-2.5 py-1 text-[10px] font-medium text-[#6F5A60]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#2B6433]" />
          <span>Clear Screen · mmHg</span>
        </div>
      </div>
    </div>
  );
}

export function PwaBentoVisual() {
  return (
    <div className="relative flex h-52 items-end justify-center overflow-hidden rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] bg-dot-subtle pt-5 px-4">
      <div className="w-full max-w-[240px] rounded-t-2xl border border-b-0 border-[#DFD5CB] bg-white px-4 pt-3 pb-4 shadow-heidi-sm space-y-3">
        <div className="mx-auto h-1 w-9 rounded-full bg-[#EAE3DC]" />
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6F5A60]">
            <Smartphone className="h-3.5 w-3.5 text-[#28030F]" />
            <span className="font-data text-[#28030F]">ABBA-640</span>
          </span>
          <span className="font-data text-[10px] font-medium text-[#8A757B]">
            Home PWA
          </span>
        </div>

        {/* Mini tactile schedule row */}
        <div className="flex items-center justify-between rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-2.5 py-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <Pill className="h-3.5 w-3.5 shrink-0 text-[#6F5A60]" />
            <span className="truncate font-medium text-[#28030F]">
              Metformin · 8:30 AM
            </span>
          </div>
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#28030F] text-white">
            <Check className="h-2.5 w-2.5" />
          </span>
        </div>

        <div className="rounded-xl bg-[#28030F] px-3 py-2 text-center text-[11px] font-medium text-[#FCFAF8]">
          Add to Home Screen
        </div>
      </div>
    </div>
  );
}

export function BriefBentoVisual() {
  return (
    <div className="relative flex h-52 items-center justify-center overflow-hidden rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] bg-dot-subtle px-4">
      <div className="w-full max-w-[320px] rounded-2xl border border-[#EAE3DC] bg-white p-4 shadow-heidi-sm space-y-3">
        <div className="flex items-center justify-between border-b border-[#F1ECE6] pb-2.5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#28030F]" />
            <span className="text-xs font-semibold text-[#28030F]">
              14-Day Clinical Brief
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700">
            <ShieldAlert className="h-2.5 w-2.5" />
            <span>1122 Guardrail</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 py-2">
            <p className="text-[10px] text-[#6F5A60]">14D Avg BP</p>
            <p className="font-data text-sm font-medium text-[#28030F]">
              130/82
            </p>
          </div>
          <div className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 py-2">
            <p className="text-[10px] text-[#6F5A60]">Adherence</p>
            <p className="font-data text-sm font-medium text-[#28030F]">92%</p>
          </div>
        </div>

        {/* Mini trend sparkline SVG */}
        <div className="rounded-xl border border-[#EAE3DC] bg-[#FCFAF8] px-3 py-2">
          <svg viewBox="0 0 240 28" className="h-6 w-full" fill="none">
            <path
              d="M2 20 C35 17, 65 22, 95 14 C128 8, 160 15, 195 10 C215 8, 228 11, 238 9"
              stroke="#28030F"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line
              x1="0"
              y1="7"
              x2="240"
              y2="7"
              stroke="#E11D48"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.45"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
