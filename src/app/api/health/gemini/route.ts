import { NextResponse } from "next/server";
import {
  GEMINI_FLASH_MODEL,
  formatAiErrorMessage,
  runWithGeminiFallback,
} from "@/lib/gemini";

export async function GET() {
  try {
    const { result: response, backend } = await runWithGeminiFallback((ai) =>
      ai.models.generateContent({
        model: GEMINI_FLASH_MODEL,
        contents:
          "Reply with one short Urdu greeting in Roman Urdu confirming Gemini is connected.",
      })
    );

    return NextResponse.json({
      ok: true,
      backend,
      model: GEMINI_FLASH_MODEL,
      project: process.env.GOOGLE_CLOUD_PROJECT ?? null,
      reply: response.text,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: formatAiErrorMessage(error) },
      { status: 500 }
    );
  }
}
