import { NextResponse } from "next/server";
import { Type, type Schema } from "@google/genai";
import { formatAiErrorMessage, generateStructuredJson } from "@/lib/gemini";
import type { MedicationItem } from "@/lib/types";

export const maxDuration = 60;

interface PrescriptionExtraction {
  is_readable: boolean;
  medications: {
    name: string;
    dosage: string;
    slot: "subah" | "dopahar" | "raat";
    time_label: string;
    purpose: string;
  }[];
  notes: string;
}

const PRESCRIPTION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    is_readable: { type: Type.BOOLEAN },
    medications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          dosage: { type: Type.STRING },
          slot: {
            type: Type.STRING,
            enum: ["subah", "dopahar", "raat"],
          },
          time_label: { type: Type.STRING },
          purpose: { type: Type.STRING },
        },
        required: ["name", "dosage", "slot", "time_label", "purpose"],
      },
    },
    notes: { type: Type.STRING },
  },
  required: ["is_readable", "medications", "notes"],
};

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("image");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { ok: false, error: "Please upload a prescription photo." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType =
      (file.type || "image/jpeg").split(";")[0].trim() || "image/jpeg";

    const extracted = await generateStructuredJson<PrescriptionExtraction>({
      systemInstruction: `You are a prescription OCR assistant for SehatSaathi.
Read the uploaded doctor's prescription ("parchi") photo and extract prescribed oral/routine medications into morning (subah), afternoon (dopahar), or night (raat) slots.
SAFETY:
- Extract ONLY clearly visible medicines. If handwriting is illegible, skip uncertain items or mark is_readable=false.
- If a medicine is prescribed twice daily (BD / 1+0+1), emit one entry for "subah" and one entry for "raat".
- Never invent or alter doses.`,
      contents: [
        {
          inlineData: {
            data: buffer.toString("base64"),
            mimeType,
          },
        },
        {
          text: "Extract the medication list and dosing slots from this prescription.",
        },
      ],
      responseSchema: PRESCRIPTION_SCHEMA,
      temperature: 0.1,
    });

    if (!extracted.is_readable || extracted.medications.length === 0) {
      return NextResponse.json({
        ok: false,
        error:
          "Prescription text was unclear. Please upload a sharper photo or add medicines manually.",
      });
    }

    const medications: MedicationItem[] = extracted.medications.map((m, idx) => ({
      id: `med-ocr-${Date.now()}-${idx}`,
      name: m.name,
      dosage: m.dosage,
      slot: m.slot,
      time_label: m.time_label,
      purpose: m.purpose,
    }));

    return NextResponse.json({
      ok: true,
      medications,
      notes: extracted.notes,
    });
  } catch (error) {
    console.error("Prescription OCR error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: formatAiErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
