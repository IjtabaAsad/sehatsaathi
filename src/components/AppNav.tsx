"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  FileText,
  HeartPulse,
  Mic,
  RotateCcw,
  UserCheck,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { AppLang } from "@/lib/i18n/types";

const LANG_OPTIONS: { code: AppLang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ur", label: "اردو" },
  { code: "roman", label: "Roman Urdu" },
];

export function AppNav() {
  const pathname = usePathname();
  const { lang, setLang, t } = useLanguage();
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const navItems = [
    { href: "/patient", label: t.nav.patient, icon: Mic },
    { href: "/dashboard", label: t.nav.dashboard, icon: Activity },
    { href: "/brief", label: t.nav.brief, icon: FileText },
    { href: "/auth", label: t.nav.signIn, icon: UserCheck },
  ];

  async function handleResetDemo() {
    if (resetting) return;
    setResetting(true);
    setResetMessage(null);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to reset demo");
      }
      setResetMessage(t.nav.resetDone);
      window.dispatchEvent(new CustomEvent("sehatsaathi:reset"));
      setTimeout(() => setResetMessage(null), 3000);
    } catch (err) {
      setResetMessage(err instanceof Error ? err.message : "Reset failed");
      setTimeout(() => setResetMessage(null), 4000);
    } finally {
      setResetting(false);
    }
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs transition group-hover:bg-emerald-800">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div className="text-start">
            <span className="block text-lg font-bold tracking-tight text-slate-900">
              {t.brand.name}
            </span>
            <p className="text-xs text-slate-500">{t.brand.tagline}</p>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5">
          {/* invo.pk-inspired 3-way language switcher */}
          <div
            role="group"
            aria-label="Language switcher"
            className="me-1 inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5"
          >
            {LANG_OPTIONS.map((opt) => {
              const active = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLang(opt.code)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-white text-emerald-800 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href === "/patient" && pathname.startsWith("/p/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={handleResetDemo}
            disabled={resetting}
            title={t.nav.resetDemo}
            className="ms-1 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw
              className={`h-3.5 w-3.5 ${resetting ? "animate-spin" : ""}`}
            />
            <span>{resetting ? "..." : t.nav.resetDemo}</span>
          </button>

          {resetMessage && (
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
              {resetMessage}
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}
