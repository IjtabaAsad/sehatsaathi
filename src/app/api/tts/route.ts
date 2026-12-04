import { NextResponse } from "next/server";
import { formatAiErrorMessage } from "@/lib/gemini";
import { synthesizeUrduSpeech, type TtsProvider } from "@/lib/tts";

export const maxDuration = 60;

const DEFAULT_SAMPLE_URDU =
  "السلام علیکم ابا جان! آج آپ کی طبیعت کیسی ہے؟ کیا آپ نے صبح کی دوائی وقت پر لے لی ہے؟";

async function handleTts(params: {
  text: string;
  provider?: TtsProvider;
  geminiVoice?: string;
  chirpVoice?: string;
}) {
  const result = await synthesizeUrduSpeech(params);

  const headers = new Headers({
    "Content-Type": result.contentType,
    "Content-Length": String(result.audioBuffer.length),
    "X-TTS-Provider": result.providerUsed,
    "X-TTS-Latency-Ms": String(result.latencyMs),
    "Cache-Control": "no-store",
  });

  if (result.fallbackReason) {
    headers.set("X-TTS-Fallback-Reason", result.fallbackReason.slice(0, 200));
  }

  return new NextResponse(new Uint8Array(result.audioBuffer), {
    status: 200,
    headers,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      provider?: TtsProvider;
      geminiVoice?: string;
      chirpVoice?: string;
    };

    const text = body.text?.trim();
    if (!text) {
      return NextResponse.json(
        { ok: false, error: "text is required" },
        { status: 400 }
      );
    }

    return await handleTts({
      text,
      provider: body.provider,
      geminiVoice: body.geminiVoice,
      chirpVoice: body.chirpVoice,
    });
  } catch (error) {
    console.error("TTS POST error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: formatAiErrorMessage(error),
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const text = searchParams.get("text")?.trim() || DEFAULT_SAMPLE_URDU;
    const provider =
      (searchParams.get("provider") as TtsProvider | null) ?? "auto";
    const geminiVoice = searchParams.get("geminiVoice")?.trim() || undefined;
    const chirpVoice = searchParams.get("chirpVoice")?.trim() || undefined;

    return await handleTts({
      text,
      provider,
      geminiVoice,
      chirpVoice,
    });
  } catch (error) {
    console.error("TTS GET error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: formatAiErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
