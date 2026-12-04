"use client";

import { useState } from "react";
import { Loader2, Play, Volume2 } from "lucide-react";
import { MarketingNav } from "@/components/MarketingNav";

const SAMPLE_LINES = [
  {
    label: "Greeting + Meds Check (Warm Urdu)",
    text: "السلام علیکم ابا جان! آج آپ کی طبیعت کیسی ہے؟ کیا آپ نے صبح کی دوائی وقت پر لے لی ہے؟",
  },
  {
    label: "Vision Reading Confirmation (164/98)",
    text: "ابا جان، آپ کا بلڈ پریشر ایک سو چونسٹھ بٹا اٹھانوے ریکارڈ ہو گیا ہے۔ تھوڑا آرام کریں، میں نے بلال کو اطلاع دے دی ہے۔",
  },
  {
    label: "Emergency 1122 Guardrail",
    text: "ابا جان، سینے میں درد کی صورت میں فوراً بلال کو بلائیں یا ایک ایک دو دو پر کال کر کے قریبی ایمرجنسی تشریف لے جائیں۔",
  },
];

export default function TtsVerificationPage() {
  const [text, setText] = useState(SAMPLE_LINES[0].text);
  const [provider, setProvider] = useState<"gemini" | "chirp3" | "auto">("gemini");
  const [geminiVoice, setGeminiVoice] = useState("Kore");
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<{
    providerUsed: string | null;
    latencyMs: string | null;
    fallbackReason: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function testSpeech(selectedProvider = provider) {
    setLoading(true);
    setError(null);
    setMeta(null);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    try {
      const clientStart = performance.now();
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          provider: selectedProvider,
          geminiVoice,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json()) as { error?: string };
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

      const serverLatency = res.headers.get("X-TTS-Latency-Ms");
      const totalLatency = Math.round(performance.now() - clientStart);

      setMeta({
        providerUsed: res.headers.get("X-TTS-Provider"),
        latencyMs: serverLatency
          ? `${serverLatency} ms server (${totalLatency} ms total)`
          : `${totalLatency} ms total`,
        fallbackReason: res.headers.get("X-TTS-Fallback-Reason"),
      });

      const audio = new Audio(url);
      await audio.play();
    } catch (err) {
      setError(err instanceof Error ? err.message : "TTS test failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FCFAF8] text-[#28030F]" dir="ltr">
      <MarketingNav />
      <div className="mx-auto max-w-2xl px-4 py-10 space-y-6">
        <div className="rounded-2xl border border-[#EFE7E0] bg-white p-6 space-y-5">
          <div>
            <span className="inline-block rounded-full bg-[#F9F4F1] px-3 py-1 text-xs font-medium text-[#2B6433] border border-[#EFE7E0]">
              Urdu Audio Diagnostic
            </span>
            <h1 className="font-editorial mt-2 text-3xl text-[#28030F]">
              Pakistani Urdu Voice &amp; Latency Verification
            </h1>
            <p className="mt-1 text-sm text-[#755760]">
              Listen directly to <strong>gemini-3.8-flash-tts</strong> vs{" "}
              <strong>Google Cloud Chirp 3 HD</strong> and verify natural Urdu
              pronunciation.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_LINES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => setText(sample.text)}
                className="rounded-xl border border-[#EFE7E0] bg-[#F9F4F1] px-3 py-1.5 text-xs font-medium text-[#28030F] hover:border-[#28030F] cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="urdu-copy w-full rounded-xl border border-[#EFE7E0] bg-[#FCFAF8] p-3.5 text-lg leading-relaxed text-[#28030F] focus:border-[#28030F] focus:bg-white focus:outline-none"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium uppercase text-[#755760]">
                Engine Mode
              </label>
              <select
                value={provider}
                onChange={(e) =>
                  setProvider(e.target.value as "gemini" | "chirp3" | "auto")
                }
                className="mt-1 w-full rounded-xl border border-[#EFE7E0] bg-white px-3 py-2 text-sm font-medium text-[#28030F]"
              >
                <option value="gemini">Gemini 3.8 Flash TTS (Primary)</option>
                <option value="chirp3">Google Cloud Chirp 3 HD</option>
                <option value="auto">Auto (Gemini + Chirp 3 Fallback)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase text-[#755760]">
                Gemini Voice
              </label>
              <select
                value={geminiVoice}
                onChange={(e) => setGeminiVoice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#EFE7E0] bg-white px-3 py-2 text-sm font-medium text-[#28030F]"
              >
                <option value="Kore">Kore (Warm Female)</option>
                <option value="Aoede">Aoede (Calm Female)</option>
                <option value="Charon">Charon (Gentle Male)</option>
                <option value="Puck">Puck (Conversational)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={loading || !text.trim()}
            onClick={() => void testSpeech(provider)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#28030F] px-5 py-3 text-sm font-medium text-[#FCFAF8] hover:bg-[#3e0b1b] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4 text-[#FBF582]" />
            )}
            <span>
              {loading ? "Synthesizing..." : "Generate & Play Urdu Voice"}
            </span>
          </button>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">
              {error}
            </div>
          )}

          {meta && (
            <div className="rounded-xl border border-[#EFE7E0] bg-[#F9F4F1] p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-medium text-[#2B6433]">
                <Volume2 className="h-4 w-4" />
                <span>Provider: {meta.providerUsed}</span>
              </div>
              <p className="font-data text-xs text-[#755760]">
                Latency: {meta.latencyMs}
              </p>
              {meta.fallbackReason && (
                <p className="text-xs text-amber-800">
                  Fallback triggered: {meta.fallbackReason}
                </p>
              )}
              {audioUrl && (
                <audio controls src={audioUrl} className="mt-2 w-full" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
