"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { AppLang } from "@/lib/i18n/types";

const OPTIONS: { code: AppLang; label: string; hint: string }[] = [
  { code: "en", label: "English", hint: "Default" },
  { code: "ur", label: "اردو", hint: "Pakistani Urdu" },
  { code: "roman", label: "Roman Urdu", hint: "Conversational" },
];

export function LanguageDropdown({
  variant = "icon",
}: {
  variant?: "icon" | "frosted";
}) {
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  const current = OPTIONS.find((o) => o.code === lang) ?? OPTIONS[0];

  return (
    <div ref={rootRef} className="relative inline-block text-left" dir="ltr">
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Change language"
          aria-expanded={open}
          title={`Language: ${current.label}`}
          className={`flex h-9 w-9 items-center justify-center rounded-xl transition cursor-pointer ${
            open
              ? "bg-[#F9F4F1] text-[#2B6433]"
              : "text-[#755760] hover:bg-[#F6ECE4] hover:text-[#28030F]"
          }`}
        >
          <Globe className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Change language"
          aria-expanded={open}
          className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-white/75 px-3.5 text-sm font-medium text-[#28030F] backdrop-blur-xs shadow-heidi-xs transition hover:bg-white/90 cursor-pointer"
        >
          <Globe className="h-4 w-4 text-[#28030F]" strokeWidth={1.75} />
          <span>{current.label}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-[#755760] transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {open && (
        <div
          className={`absolute ${
            variant === "frosted" ? "bottom-11 left-0" : "top-11 right-0"
          } z-50 w-48 rounded-2xl border border-[#F4E7DD] bg-white p-1.5 shadow-heidi-md`}
          dir="ltr"
        >
          {OPTIONS.map((opt) => {
            const active = opt.code === lang;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  setLang(opt.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition cursor-pointer ${
                  active
                    ? "bg-[#F9F4F1] text-[#28030F]"
                    : "text-[#28030F] hover:bg-[#FCFAF8]"
                }`}
              >
                <div>
                  <p className="font-medium leading-tight">{opt.label}</p>
                  <p className="text-[11px] text-[#755760]">{opt.hint}</p>
                </div>
                {active && (
                  <Check
                    className="h-4 w-4 shrink-0 text-[#2B6433]"
                    strokeWidth={2}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
