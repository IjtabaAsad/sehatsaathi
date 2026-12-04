import type { Metadata } from "next";
import {
  Noto_Sans_Arabic,
  Plus_Jakarta_Sans,
  Space_Grotesk,
} from "next/font/google";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans-ui",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono-data",
  subsets: ["latin"],
  display: "swap",
});

const notoSansArabic = Noto_Sans_Arabic({
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic-sans",
  subsets: ["arabic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SehatSaathi — Proactive Home Care for Aging Parents",
  description:
    "Installable Urdu voice companion (PWA) for parents paired with a real-time caregiver health portal and 1-page doctor briefs.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "SehatSaathi",
    statusBarStyle: "default",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${plusJakarta.variable} ${spaceGrotesk.variable} ${notoSansArabic.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FCFAF8] text-[#28030F] selection:bg-[#FBF582] selection:text-[#28030F]">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
