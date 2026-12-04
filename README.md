# SehatSaathi

**Proactive Urdu-First Home Chronic-Care Companion for Aging Parents**  
Built for **DevFest Pakistan 2026 Buildathon — Agents of Change**

**Live App:** [https://sehatsaathi-flax.vercel.app](https://sehatsaathi-flax.vercel.app)

---

## Problem
Millions of elderly parents in Pakistan manage hypertension and diabetes at home while their adult children work remotely or abroad. Existing health apps require English literacy, account passwords, and manual data entry—causing missed medication doses, unlogged home BP/sugar readings, and delayed warning signs before emergencies.

## Solution
SehatSaathi pairs a **zero-password, installable Parent PWA** (with natural Pakistani Urdu, Roman Urdu, and English support + spoken Urdu audio replies) with a **real-time Caregiver Portal**.

### Core AI Agents & Clinical Guardrails
- **Multilingual Voice Check-in Agent:** Parents tap once and speak naturally in Urdu about how they feel or missed doses. Gemini extracts structured symptoms, severity, and adherence, then speaks back a calming reply in natural Urdu audio.
- **Vision Meter Reader & Retake Shield:** Reads home blood pressure monitor and glucometer photos using Gemini Vision while strictly refusing to guess digits on blurry or obscured screens—paired with quick manual entry fallback.
- **Prescription Parsing Agent:** Extracts medicines, dosages, and Pakistani daily slots (*Subah / Dopahar / Raat*) directly from prescription photos during onboarding.
- **Clinical Trend Triage & Escalation Agents:** Evaluates 14-day vitals and adherence trends against personalized targets, enforces deterministic Rescue `1122` emergency thresholds (`BP ≥ 180/120`, `Sugar ≥ 350` or `< 55`, chest pain/breathlessness), generates caregiver alert previews, and compiles a printable 1-page **Doctor Visit Brief**.

## Tech Stack
- **Frontend & Backend:** Next.js 16 (App Router), React, TypeScript, Tailwind CSS
- **AI & Speech:** Google Gemini (`@google/genai`), Gemini Urdu TTS + Google Cloud TTS Chirp 3 HD fallback
- **Database & Auth:** Supabase PostgreSQL & Storage
- **Deployment:** Vercel

## Local Development

```bash
npm install
npm run dev
```

Configure environment variables in `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`).
