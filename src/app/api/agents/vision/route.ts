import { NextResponse, after } from "next/server";
import { Type, type Schema } from "@google/genai";
import { runTriageAgent } from "@/lib/agents/triage";
import { resolvePatientId } from "@/lib/clinical";
import { formatAiErrorMessage, generateStructuredJson } from "@/lib/gemini";
import { DEVICE_PHOTOS_BUCKET, getSupabaseAdmin } from "@/lib/supabase";

export const maxDuration = 60;

interface VisionExtraction {
  is_clear: boolean;
  device_type: "bp" | "sugar" | "unknown";
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  sugar_mg_dl: number | null;
  confidence: "high" | "medium" | "low";
  retry_message_ur: string;
  retry_message_roman: string;
  retry_message_en: string;
}

const VISION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    is_clear: {
      type: Type.BOOLEAN,
      description:
        "True ONLY if a BP monitor or glucometer LCD screen has unmistakably readable numbers.",
    },
    device_type: {
      type: Type.STRING,
      enum: ["bp", "sugar", "unknown"],
    },
    systolic: { type: Type.INTEGER, nullable: true },
    diastolic: { type: Type.INTEGER, nullable: true },
    pulse: { type: Type.INTEGER, nullable: true },
    sugar_mg_dl: { type: Type.INTEGER, nullable: true },
    confidence: {
      type: Type.STRING,
      enum: ["high", "medium", "low"],
    },
    retry_message_ur: {
      type: Type.STRING,
      description: "Polite message in pure Urdu script (اردو) asking for a clearer photo if unclear.",
    },
    retry_message_roman: {
      type: Type.STRING,
      description: "Polite message in pure Roman Urdu asking for a clearer photo if unclear.",
    },
    retry_message_en: {
      type: Type.STRING,
      description: "Polite message in pure English asking for a clearer photo if unclear.",
    },
  },
  required: [
    "is_clear",
    "device_type",
    "confidence",
    "retry_message_ur",
    "retry_message_roman",
    "retry_message_en",
  ],
};

function hasValidNumericReading(v: VisionExtraction): boolean {
  if (!v.is_clear || v.confidence === "low") {
    return false;
  }
  if (v.device_type === "bp") {
    return (
      v.systolic != null &&
      v.diastolic != null &&
      v.systolic >= 50 &&
      v.systolic <= 280 &&
      v.diastolic >= 30 &&
      v.diastolic <= 180 &&
      v.systolic > v.diastolic
    );
  }
  if (v.device_type === "sugar") {
    return (
      v.sugar_mg_dl != null && v.sugar_mg_dl >= 20 && v.sugar_mg_dl <= 900
    );
  }
  return false;
}

function getExtensionFromMime(mime: string): string {
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  return "jpg";
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let rawPatientIdentifier: string | null = null;
    let imageBuffer: Buffer | null = null;
    let mimeType = "image/jpeg";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const pid = formData.get("patientId");
      if (typeof pid === "string" && pid.trim()) {
        rawPatientIdentifier = pid.trim();
      }
      const imageFile = formData.get("image");
      if (imageFile instanceof File && imageFile.size > 0) {
        imageBuffer = Buffer.from(await imageFile.arrayBuffer());
        mimeType =
          (imageFile.type || "image/jpeg").split(";")[0].trim() || "image/jpeg";
      }
    } else {
      const body = (await request.json()) as {
        patientId?: string;
        imageBase64?: string;
        mimeType?: string;
      };
      if (body.patientId?.trim()) {
        rawPatientIdentifier = body.patientId.trim();
      }
      if (body.imageBase64?.trim()) {
        const match = body.imageBase64.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          mimeType =
            (body.mimeType || match[1]).split(";")[0].trim() || "image/jpeg";
          imageBuffer = Buffer.from(match[2], "base64");
        } else {
          mimeType =
            (body.mimeType || "image/jpeg").split(";")[0].trim() || "image/jpeg";
          imageBuffer = Buffer.from(body.imageBase64.trim(), "base64");
        }
      }
    }

    if (!imageBuffer || imageBuffer.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Please upload a device photo." },
        { status: 400 }
      );
    }

    const patientId = await resolvePatientId(rawPatientIdentifier);
    const supabase = getSupabaseAdmin();

    let imageUrl: string | null = null;
    const ext = getExtensionFromMime(mimeType);
    const storagePath = `${patientId}/${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from(DEVICE_PHOTOS_BUCKET)
      .upload(storagePath, imageBuffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (!uploadError) {
      const { data: urlData } = supabase.storage
        .from(DEVICE_PHOTOS_BUCKET)
        .getPublicUrl(storagePath);
      imageUrl = urlData.publicUrl;
    }

    const extracted = await generateStructuredJson<VisionExtraction>({
      systemInstruction: `You are Agent 2 (Vision Vitals Logger Agent) for SehatSaathi.
Inspect the uploaded image of a home blood pressure monitor or blood glucometer.
CRITICAL SAFETY RULE:
- NEVER guess or hallucinate numbers if the screen is blurry, out of focus, obscured by glare/reflection, partially cropped, or does not clearly show medical device digits.
- If uncertain, set is_clear = false, device_type = "unknown", confidence = "low", leave numeric fields null, and write polite retry messages strictly separated into pure Urdu script (retry_message_ur), pure Roman Urdu (retry_message_roman), and pure English (retry_message_en).`,
      contents: [
        {
          inlineData: {
            data: imageBuffer.toString("base64"),
            mimeType,
          },
        },
        {
          text: "Extract exact vital signs from this medical device display, or reject if blurry/unreadable.",
        },
      ],
      responseSchema: VISION_SCHEMA,
      temperature: 0,
    });

    if (!hasValidNumericReading(extracted)) {
      const retryUr =
        extracted.retry_message_ur ||
        "تصویر صاف نہیں ہے یا مشین کے نمبر پڑھے نہیں جا رہے۔ براہ کرم اچھی روشنی میں دوبارہ سیدھی تصویر لیں۔";
      const retryRoman =
        extracted.retry_message_roman ||
        "Tasveer saaf nahi hai ya machine ke number parh nahi aaye. Meharbani karke achi roshni mein dobara seedhi tasveer lein.";
      const retryEn =
        extracted.retry_message_en ||
        "The screen is blurry or obscured. Please take another clear photo in bright light.";

      await supabase.from("agent_events").insert({
        patient_id: patientId,
        agent_name: "VisionAgent",
        action_summary:
          "Rejected unclear or unreadable device photo (safety guardrail: refused to guess digits) and requested retry.",
        reasoning_json: {
          is_clear: extracted.is_clear,
          device_type: extracted.device_type,
          confidence: extracted.confidence,
          image_url: imageUrl,
        },
      });

      return NextResponse.json({
        ok: false,
        needs_retry: true,
        retry_message_urdu: retryUr,
        retry_message_roman: retryRoman,
        retry_message_en: retryEn,
        confidence: extracted.confidence,
        image_url: imageUrl,
      });
    }

    const { data: vital, error: vitalError } = await supabase
      .from("vitals_logs")
      .insert({
        patient_id: patientId,
        type: extracted.device_type,
        systolic: extracted.device_type === "bp" ? extracted.systolic : null,
        diastolic: extracted.device_type === "bp" ? extracted.diastolic : null,
        sugar_mg_dl:
          extracted.device_type === "sugar" ? extracted.sugar_mg_dl : null,
        source: "vision",
        image_url: imageUrl,
      })
      .select("*")
      .single();

    if (vitalError || !vital) {
      throw new Error(
        `Failed saving vitals log: ${vitalError?.message ?? "unknown error"}`
      );
    }

    const readingText =
      extracted.device_type === "bp"
        ? `BP ${extracted.systolic}/${extracted.diastolic} mmHg${extracted.pulse ? ` (Pulse ${extracted.pulse})` : ""}`
        : `Blood Sugar ${extracted.sugar_mg_dl} mg/dL`;

    const { error: eventError } = await supabase.from("agent_events").insert({
      patient_id: patientId,
      agent_name: "VisionAgent",
      action_summary: `Extracted ${readingText} from device photo (confidence: ${extracted.confidence}).`,
      reasoning_json: {
        vital_id: vital.id,
        device_type: extracted.device_type,
        systolic: extracted.systolic,
        diastolic: extracted.diastolic,
        pulse: extracted.pulse,
        sugar_mg_dl: extracted.sugar_mg_dl,
        confidence: extracted.confidence,
        image_url: imageUrl,
      },
    });

    if (eventError) {
      throw new Error(`Failed logging VisionAgent event: ${eventError.message}`);
    }

    const immediateIsEmergency =
      extracted.device_type === "bp"
        ? (extracted.systolic ?? 0) >= 180 || (extracted.diastolic ?? 0) >= 120
        : (extracted.sugar_mg_dl ?? 0) >= 350 || (extracted.sugar_mg_dl ?? 100) < 55;
    const immediateRiskLevel = immediateIsEmergency
      ? "red"
      : extracted.device_type === "bp" &&
          ((extracted.systolic ?? 0) >= 160 || (extracted.diastolic ?? 0) >= 95)
        ? "red"
        : extracted.device_type === "bp" &&
            ((extracted.systolic ?? 0) > 140 || (extracted.diastolic ?? 0) > 90)
          ? "amber"
          : extracted.device_type === "sugar" && (extracted.sugar_mg_dl ?? 0) > 200
            ? "amber"
            : "green";

    after(async () => {
      try {
        await runTriageAgent({
          patientId,
          triggerSource: "VisionAgent",
        });
      } catch (triageErr) {
        console.warn(
          "Background TriageAgent after VisionAgent failed:",
          formatAiErrorMessage(triageErr)
        );
      }
    });

    const triage = {
      risk_level: immediateRiskLevel,
      is_emergency: immediateIsEmergency,
    };

    const confirmationUr =
      extracted.device_type === "bp"
        ? `آپ کا بلڈ پریشر ${extracted.systolic}/${extracted.diastolic} محفوظ ہو گیا ہے۔`
        : `آپ کی بلڈ شوگر ${extracted.sugar_mg_dl} محفوظ ہو گئی ہے۔`;

    const confirmationRoman =
      extracted.device_type === "bp"
        ? `Aapka Blood Pressure ${extracted.systolic}/${extracted.diastolic} record ho gaya hai.`
        : `Aapki Blood Sugar ${extracted.sugar_mg_dl} mg/dL record ho gayi hai.`;

    const confirmationEn =
      extracted.device_type === "bp"
        ? `Blood pressure ${extracted.systolic}/${extracted.diastolic} mmHg has been saved.`
        : `Blood sugar ${extracted.sugar_mg_dl} mg/dL has been saved.`;

    return NextResponse.json({
      ok: true,
      needs_retry: false,
      vital,
      pulse: extracted.pulse,
      confidence: extracted.confidence,
      confirmation_urdu: confirmationUr,
      confirmation_roman: confirmationRoman,
      confirmation_en: confirmationEn,
      triage,
    });
  } catch (error) {
    console.error("VisionAgent error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: formatAiErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
