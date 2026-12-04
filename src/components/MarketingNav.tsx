"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { BotanicalMark } from "@/components/BotanicalMark";
import { LanguageDropdown } from "@/components/LanguageDropdown";
import { useLanguage } from "@/lib/i18n/LanguageContext";

function MarketingNavInner() {
  const pathname = usePathname();
  const { lang, t } = useLanguage();
  const isUr = lang === "ur";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [showBanner, setShowBanner] = useState(true);

  useEffect(() => {
    try {
      const hasCookie = document.cookie
        .split(";")
        .some((c) => c.trim().startsWith("sehat_caregiver_id="));
      if (!hasCookie) {
        localStorage.removeItem("sehatsaathi:caregiver");
        setSignedIn(false);
        return;
      }
      setSignedIn(true);
    } catch {
      setSignedIn(false);
    }
  }, [pathname]);

  async function handleSignOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      localStorage.removeItem("sehatsaathi:caregiver");
    } finally {
      setSignedIn(false);
      window.location.assign("/auth");
    }
  }

  const navLinks = [
    { href: "/#how-it-works", label: t.nav.howItWorks },
    { href: "/#safety", label: t.nav.safety },
    { href: "/#pricing", label: t.nav.pricing },
  ];

  return (
    <>
      {/* Subtle Top Utility Strip — Permanently LTR Locked */}
      {showBanner && (
        <div
          className="no-print relative flex items-center justify-center bg-[#FBF582] px-10 py-2 text-center text-[12.5px] font-normal text-[#28030F]"
          dir="ltr"
        >
          <div>
            <span className={isUr ? "urdu-copy" : ""}>
              {isUr
                ? "پاکستانی خاندانوں کے لیے · گھر کے موجودہ بی پی اور شوگر میٹر کے ساتھ کام کرتا ہے · "
                : lang === "roman"
                  ? "Pakistani gharano ke liye · Ghar ke maujooda BP aur sugar meter ke sath kaam karta hai · "
                  : "Built for Pakistani families · Works with any home BP monitor or glucometer · "}
            </span>
            <Link
              href="/patient"
              className={`font-medium underline decoration-[#28030F]/50 underline-offset-4 hover:decoration-[#28030F] ${
                isUr ? "urdu-copy" : ""
              }`}
            >
              {isUr
                ? "والدین کوڈ درج کریں"
                : lang === "roman"
                  ? "Parent Code Kholein"
                  : "Parent Pairing Code"}
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setShowBanner(false)}
            aria-label="Close announcement banner"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#28030F]/70 transition hover:bg-[#28030F]/10 hover:text-[#28030F] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Sticky Frosted Header — Permanently LTR Locked */}
      <header
        className="no-print sticky top-0 z-50 border-b border-[#EFE7E0] bg-[#FCFAF8]/90 backdrop-blur-md"
        dir="ltr"
      >
        <div className="mx-auto flex h-[68px] max-w-[1160px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <BotanicalMark className="h-6 w-6 text-[#28030F] transition-transform duration-300 group-hover:rotate-12" />
            <span className="font-editorial text-[24px] leading-none tracking-[-0.02em] text-[#28030F]">
              {t.brand.name}
            </span>
          </Link>

          <nav
            aria-label="Primary"
            dir="ltr"
            className="hidden items-center gap-7 text-[14px] font-normal text-[#28030F] lg:flex"
          >
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`py-1 transition-colors hover:text-[#2B6433] ${
                  isUr ? "urdu-copy" : ""
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageDropdown variant="icon" />

            {signedIn ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="hidden sm:inline-flex rounded-xl px-3 py-2 text-[13px] font-medium text-[#6F5A60] transition-colors hover:bg-[#F9F4F1] hover:text-[#28030F] cursor-pointer"
                >
                  {isUr ? "سائن آؤٹ" : "Sign Out"}
                </button>
                <Link
                  href="/dashboard"
                  className={`inline-flex h-[38px] items-center rounded-xl bg-[#28030F] px-4 text-[13.5px] font-medium text-[#FCFAF8] transition-colors hover:bg-[#3e0b1b] ${
                    isUr ? "urdu-copy" : ""
                  }`}
                >
                  {isUr ? "ڈیش بورڈ کھولیں" : "Go to Dashboard"}
                </Link>
              </div>
            ) : (
              <>
                {pathname !== "/auth" && (
                  <Link
                    href="/auth"
                    className={`hidden sm:inline-flex rounded-xl px-3.5 py-2 text-[13.5px] font-medium text-[#28030F] transition-colors hover:bg-[#F9F4F1] ${
                      isUr ? "urdu-copy" : ""
                    }`}
                  >
                    {t.nav.signIn}
                  </Link>
                )}

                {pathname !== "/onboarding" && (
                  <Link
                    href="/auth?mode=signup"
                    className={`inline-flex h-[38px] items-center rounded-xl bg-[#28030F] px-4 text-[13.5px] font-medium text-[#FCFAF8] transition-colors hover:bg-[#3e0b1b] ${
                      isUr ? "urdu-copy" : ""
                    }`}
                  >
                    {t.nav.getStarted}
                  </Link>
                )}
              </>
            )}

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE7E0] bg-white text-[#28030F] lg:hidden cursor-pointer"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Clean Responsive Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="border-t border-[#EFE7E0] bg-[#FCFAF8] px-5 py-4 space-y-2 lg:hidden">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-xl px-3 py-2 text-sm text-[#28030F] hover:bg-[#F9F4F1] ${
                  isUr ? "urdu-copy" : ""
                }`}
              >
                {item.label}
              </Link>
            ))}
            {pathname !== "/auth" && (
              <Link
                href="/auth"
                onClick={() => setMobileOpen(false)}
                className={`block rounded-xl px-3 py-2 text-sm font-medium text-[#28030F] hover:bg-[#F9F4F1] sm:hidden ${
                  isUr ? "urdu-copy" : ""
                }`}
              >
                {t.nav.signIn}
              </Link>
            )}
          </div>
        )}
      </header>
    </>
  );
}

export function MarketingNav() {
  return (
    <Suspense
      fallback={<div className="no-print h-[100px] bg-[#FCFAF8]" />}
    >
      <MarketingNavInner />
    </Suspense>
  );
}
