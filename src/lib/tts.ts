import { Modality } from "@google/genai";
import { GoogleAuth } from "google-auth-library";
import { runWithModelFallback } from "./gemini";

export const GEMINI_TTS_MODEL =
  process.env.GEMINI_TTS_MODEL?.trim() || "gemini-3.8-flash-tts";

export const GEMINI_TTS_FALLBACK_MODEL =
  process.env.GEMINI_TTS_FALLBACK_MODEL?.trim() ||
  "gemini-2.5-flash-preview-tts";

export type TtsProvider = "auto" | "gemini" | "chirp3";

export interface TtsSynthesisResult {
  audioBuffer: Buffer;
  contentType: "audio/wav" | "audio/mpeg";
  providerUsed: "gemini-3.8-flash-tts" | "gemini-2.5-flash-preview-tts" | "cloud-tts-chirp3-hd";
  latencyMs: number;
  fallbackReason?: string;
}

function parseCloudCredentials(): Record<string, unknown> | undefined {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

const cloudCredentials = parseCloudCredentials();
const cloudAuth = new GoogleAuth({
  scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  ...(cloudCredentials ? { credentials: cloudCredentials } : {}),
});

/**
 * Ensures raw L16 PCM audio from Gemini includes a valid 44-byte RIFF/WAV header
 * so all desktop and mobile browsers can play it natively.
 */
function ensureWavBuffer(rawBuffer: Buffer, mimeType?: string): Buffer {
  if (
    rawBuffer.length >= 12 &&
    rawBuffer.subarray(0, 4).toString("ascii") === "RIFF"
  ) {
    return rawBuffer;
  }

  let sampleRate = 24000;
  const rateMatch = mimeType?.match(/rate=(\d+)/i);
  if (rateMatch?.[1]) {
    const parsed = Number.parseInt(rateMatch[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      sampleRate = parsed;
    }
  }

  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = rawBuffer.length;

  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, rawBuffer]);
}

async function synthesizeWithGemini(
  text: string,
  voiceName = "Kore"
): Promise<{
  audioBuffer: Buffer;
  contentType: "audio/wav";
  providerUsed: "gemini-3.8-flash-tts" | "gemini-2.5-flash-preview-tts";
}> {
  const { result: response, modelUsed } = await runWithModelFallback(
    GEMINI_TTS_MODEL,
    (ai, model) =>
      ai.models.generateContent({
        model,
        contents: text,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      }),
    GEMINI_TTS_FALLBACK_MODEL,
    [GEMINI_TTS_MODEL, GEMINI_TTS_FALLBACK_MODEL]
  );

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const audioPart = parts.find(
    (p) => "inlineData" in p && Boolean(p.inlineData?.data)
  );

  if (!audioPart || !("inlineData" in audioPart) || !audioPart.inlineData?.data) {
    throw new Error("Gemini TTS returned no inline audio data.");
  }

  const rawBuffer = Buffer.from(audioPart.inlineData.data, "base64");
  const wavBuffer = ensureWavBuffer(rawBuffer, audioPart.inlineData.mimeType);

  return {
    audioBuffer: wavBuffer,
    contentType: "audio/wav",
    providerUsed:
      modelUsed === GEMINI_TTS_FALLBACK_MODEL
        ? "gemini-2.5-flash-preview-tts"
        : "gemini-3.8-flash-tts",
  };
}

async function synthesizeWithChirp3(
  text: string,
  voiceName = "ur-IN-Chirp3-HD-Charon"
): Promise<{ audioBuffer: Buffer; contentType: "audio/mpeg" }> {
  const client = await cloudAuth.getClient();
  const tokenRes = await client.getAccessToken();
  const token = tokenRes.token;

  if (!token) {
    throw new Error("Unable to acquire Google Cloud ADC access token for TTS.");
  }

  const projectId = process.env.GOOGLE_CLOUD_PROJECT?.trim();
  const res = await fetch(
    "https://texttospeech.googleapis.com/v1/text:synthesize",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=utf-8",
        ...(projectId ? { "x-goog-user-project": projectId } : {}),
      },
      body: JSON.stringify({
        input: { text },
        voice: {
          languageCode: "ur-IN",
          name: voiceName,
        },
        audioConfig: {
          audioEncoding: "MP3",
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloud TTS Chirp 3 HD failed (${res.status}): ${errText}`);
  }

  const json = (await res.json()) as { audioContent?: string };
  if (!json.audioContent) {
    throw new Error("Cloud TTS returned empty audioContent.");
  }

  return {
    audioBuffer: Buffer.from(json.audioContent, "base64"),
    contentType: "audio/mpeg",
  };
}

/**
 * Synthesizes natural Urdu speech using Gemini 3.8 Flash TTS with automatic
 * fallback to Google Cloud TTS Chirp 3 HD if Gemini TTS fails.
 */
export async function synthesizeUrduSpeech(options: {
  text: string;
  provider?: TtsProvider;
  geminiVoice?: string;
  chirpVoice?: string;
}): Promise<TtsSynthesisResult> {
  const cleanText = options.text.trim();
  if (!cleanText) {
    throw new Error("Text is required for speech synthesis.");
  }

  const provider = options.provider ?? "auto";
  const start = Date.now();

  if (provider === "chirp3") {
    const res = await synthesizeWithChirp3(cleanText, options.chirpVoice);
    return {
      ...res,
      providerUsed: "cloud-tts-chirp3-hd",
      latencyMs: Date.now() - start,
    };
  }

  try {
    const res = await synthesizeWithGemini(cleanText, options.geminiVoice);
    return {
      audioBuffer: res.audioBuffer,
      contentType: res.contentType,
      providerUsed: res.providerUsed,
      latencyMs: Date.now() - start,
    };
  } catch (geminiErr) {
    if (provider === "gemini") {
      throw geminiErr;
    }
    const reason =
      geminiErr instanceof Error ? geminiErr.message : String(geminiErr);
    const fallbackStart = Date.now();
    try {
      const res = await synthesizeWithChirp3(cleanText, options.chirpVoice);
      return {
        ...res,
        providerUsed: "cloud-tts-chirp3-hd",
        latencyMs: Date.now() - fallbackStart,
        fallbackReason: reason,
      };
    } catch (chirpErr) {
      const chirpMsg =
        chirpErr instanceof Error ? chirpErr.message : String(chirpErr);
      throw new Error(
        `Gemini TTS failed (${reason}); Cloud TTS fallback failed (${chirpMsg})`
      );
    }
  }
}
