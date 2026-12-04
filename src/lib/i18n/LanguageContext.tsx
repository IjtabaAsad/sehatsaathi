"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DICTIONARIES } from "./dictionaries";
import type { AppLang, TranslationDict } from "./types";

interface LanguageContextValue {
  lang: AppLang;
  isRtl: boolean;
  setLang: (next: AppLang) => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  isRtl: false,
  setLang: () => undefined,
  t: DICTIONARIES.en,
});

const STORAGE_KEY = "sehatsaathi:lang";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLang>("en");

  const applyDocumentAttributes = useCallback((nextLang: AppLang) => {
    if (typeof document === "undefined") return;
    // Keep document root LTR at all times so navbar, logo, grid tracks, and charts never flip position.
    // Individual Urdu text blocks apply dir="rtl" locally where appropriate.
    document.documentElement.dir = "ltr";
    document.documentElement.lang = nextLang === "ur" ? "ur" : "en";
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as AppLang | null;
      if (saved === "en" || saved === "ur" || saved === "roman") {
        setLangState(saved);
        applyDocumentAttributes(saved);
        return;
      }
    } catch {
      // Ignore storage failures
    }
    applyDocumentAttributes("en");
  }, [applyDocumentAttributes]);

  const setLang = useCallback(
    (next: AppLang) => {
      setLangState(next);
      applyDocumentAttributes(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage failures
      }
    },
    [applyDocumentAttributes]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isRtl: lang === "ur",
      setLang,
      t: DICTIONARIES[lang],
    }),
    [lang, setLang]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
