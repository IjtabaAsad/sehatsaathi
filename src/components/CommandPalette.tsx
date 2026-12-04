"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ExternalLink,
  FileText,
  Globe,
  QrCode,
  Search,
  SlidersHorizontal,
  User,
  X,
} from "lucide-react";
import type { AppLang } from "@/lib/i18n/types";
import type { Patient } from "@/lib/types";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  patients: Patient[];
  currentPatient: Patient;
  onSelectPatient: (id: string) => void;
  onSelectLang: (lang: AppLang) => void;
  onOpenShare: () => void;
  onOpenLimits: () => void;
  onNavigate: (href: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  patients,
  currentPatient,
  onSelectPatient,
  onSelectLang,
  onOpenShare,
  onOpenLimits,
  onNavigate,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  const commands = [
    ...patients.map((p) => ({
      id: `patient-${p.id}`,
      group: "Switch Parent",
      label: `Switch to ${p.name}`,
      icon: User,
      action: () => {
        onSelectPatient(p.id);
        onClose();
      },
    })),
    {
      id: "share-pwa",
      group: "Parent PWA",
      label: `Pair or Install Parent Phone App (${currentPatient.pairing_code || "Code"})`,
      icon: QrCode,
      action: () => {
        onOpenShare();
        onClose();
      },
    },
    {
      id: "open-brief",
      group: "Clinic Prep",
      label: `Open 1-Page Doctor Summary (${currentPatient.name})`,
      icon: FileText,
      action: () => {
        onNavigate(`/brief?patientId=${currentPatient.id}`);
        onClose();
      },
    },
    {
      id: "open-patient-app",
      group: "Parent PWA",
      label: `Preview Parent App (${currentPatient.pairing_code || "/patient"})`,
      icon: ExternalLink,
      action: () => {
        onNavigate(
          currentPatient.pairing_code
            ? `/p/${currentPatient.pairing_code}`
            : `/patient`
        );
        onClose();
      },
    },
    {
      id: "edit-limits",
      group: "Care Targets",
      label: "Edit Safe BP & Blood Sugar Limits",
      icon: SlidersHorizontal,
      action: () => {
        onOpenLimits();
        onClose();
      },
    },
    {
      id: "lang-en",
      group: "Language",
      label: "Switch Language to English",
      icon: Globe,
      action: () => {
        onSelectLang("en");
        onClose();
      },
    },
    {
      id: "lang-ur",
      group: "Language",
      label: "Switch Language to اردو (Urdu)",
      icon: Globe,
      action: () => {
        onSelectLang("ur");
        onClose();
      },
    },
    {
      id: "lang-roman",
      group: "Language",
      label: "Switch Language to Roman Urdu",
      icon: Globe,
      action: () => {
        onSelectLang("roman");
        onClose();
      },
    },
  ];

  const filtered = commands.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#28030F]/35 px-4 pt-24 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#EAE3DC] bg-white text-[#28030F] shadow-heidi-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#EAE3DC] px-4 py-3">
          <Search className="h-4 w-4 text-[#6F5A60]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search parent, action, or setting..."
            className="w-full bg-transparent text-sm text-[#28030F] placeholder:text-[#8A757B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#6F5A60] hover:bg-[#F6F2ED] hover:text-[#28030F] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-[#6F5A60]">
              No matching actions
            </p>
          ) : (
            filtered.map((cmd) => {
              const Icon = cmd.icon ?? Activity;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={cmd.action}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-[#28030F] transition hover:bg-[#F6F2ED] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[#28030F]" />
                    <span>{cmd.label}</span>
                  </div>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[#6F5A60]">
                    {cmd.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
