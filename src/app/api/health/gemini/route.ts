import { NextResponse } from "next/server";
import {
  GEMINI_FLASH_MODEL,
  formatAiErrorMessage,
  runWithModelFallback,
  thinkingConfigForModel,
} from "@/lib/gemini";

export const maxDuration = 60;

export async function GET() {
  try {
    const { result: response, backend, modelUsed } = await runWithModelFallback(
      GEMINI_FLASH_MODEL,
      (ai, model) => {
        const thinkingConfig = thinkingConfigForModel(model);
        return ai.models.generateContent({
          model,
          contents:
            "Reply with one short Urdu greeting in Roman Urdu confirming Gemini is connected.",
          config: thinkingConfig ? { thinkingConfig } : undefined,
        });
      }
    );

    return NextResponse.json({
      ok: true,
      backend,
      model: modelUsed,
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
