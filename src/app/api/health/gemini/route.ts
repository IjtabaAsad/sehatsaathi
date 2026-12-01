import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export async function GET() {
  try {
    const ai = new GoogleGenAI({
  vertexai: true,
  project: process.env.GOOGLE_CLOUD_PROJECT,
  location: process.env.GOOGLE_CLOUD_LOCATION || "global",
});

const response = await ai.models.generateContent({
  model: "gemini-3.8-flash",
  contents: "Reply with one short Urdu greeting in Roman Urdu confirming Gemini is connected.",
});

    return NextResponse.json({
      ok: true,
      project: process.env.GOOGLE_CLOUD_PROJECT,
      reply: response.text,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}