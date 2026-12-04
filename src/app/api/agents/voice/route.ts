import { NextResponse, after } from "next/server";
import { Type, type Part, type Schema } from "@google/genai";
import { runTriageAgent } from "@/lib/agents/triage";
import { resolvePatientId } from "@/lib/clinical";
import { formatAiErrorMessage, generateStructuredJson } from "@/lib/gemini";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { CheckinSeverity } from "@/lib/types";

export const maxDuration = 60;

interface VoiceExtraction {
  transcript_urdu: string;
  transcript_roman: string;
  transcript_en: string;
  meds_taken: boolean;
  symptoms: string[];
  severity: CheckinSeverity;
  agent_reply_urdu: string;
  agent_reply_roman: string;
  agent_reply_en: string;
}

const VOICE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    transcript_urdu: {
      type: Type.STRING,
      description:
        "Accurate transcript written strictly in Urdu script (اردو) of what the patient said.",
    },
    transcript_roman: {
      type: Type.STRING,
      description:
        "Accurate transcript written strictly in conversational Roman Urdu.",
    },
    transcript_en: {
      type: Type.STRING,
      description:
        "Accurate translation written strictly in plain English.",
    },
    meds_taken: {
      type: Type.BOOLEAN,
      description:
        "Set FALSE ONLY if the patient explicitly mentions forgetting, skipping, or not taking medicine (e.g., 'dawai nahi li', 'goli bhool gaya', 'missed dose'). If they took meds OR did not mention medicine at all (general symptoms/check-in), set TRUE.",
    },
    symptoms: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Normalized clinical symptom names in English (e.g., dizziness, chest pain, shortness of breath, headache, fatigue). Empty array if none.",
    },
    severity: {
      type: Type.STRING,
      enum: ["low", "moderate", "high"],
      description:
        "low = feeling fine; moderate = mild discomfort or missed dose; high = dizziness, chest pain, breathing trouble, or severe malaise.",
    },
    agent_reply_urdu: {
      type: Type.STRING,
      description:
        "Warm, comforting 1-sentence reply (max 15 words) strictly in pure Urdu script (اردو) for fast natural speech synthesis. Never include English letters.",
    },
    agent_reply_roman: {
      type: Type.STRING,
      description:
        "Warm, comforting 1-sentence reply (max 15 words) strictly in conversational Roman Urdu.",
    },
    agent_reply_en: {
      type: Type.STRING,
      description:
        "Warm, clear 1-sentence reply (max 15 words) strictly in plain English (no Urdu/Roman words).",
    },
  },
  required: [
    "transcript_urdu",
    "transcript_roman",
    "transcript_en",
    "meds_taken",
    "symptoms",
    "severity",
    "agent_reply_urdu",
    "agent_reply_roman",
    "agent_reply_en",
  ],
};

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let rawPatientIdentifier: string | null = null;
    let transcript: string | null = null;
    let audioBase64: string | null = null;
    let audioMimeType = "audio/webm";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const pid = formData.get("patientId");
      if (typeof pid === "string" && pid.trim()) {
        rawPatientIdentifier = pid.trim();
      }
      const textField = formData.get("transcript");
      if (typeof textField === "string" && textField.trim()) {
        transcript = textField.trim();
      }
      const audioFile = formData.get("audio");
      if (audioFile instanceof File && audioFile.size > 0) {
        const buffer = Buffer.from(await audioFile.arrayBuffer());
        audioBase64 = buffer.toString("base64");
        audioMimeType =
          (audioFile.type || "audio/webm").split(";")[0].trim() || "audio/webm";
      }
    } else {
      const body = (await request.json()) as {
        patientId?: string;
        transcript?: string;
        audioBase64?: string;
        mimeType?: string;
      };
      if (body.patientId?.trim()) {
        rawPatientIdentifier = body.patientId.trim();
      }
      if (body.transcript?.trim()) {
        transcript = body.transcript.trim();
      }
      if (body.audioBase64?.trim()) {
        audioBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/, "").trim();
        audioMimeType =
          (body.mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
      }
    }

    if (!transcript && !audioBase64) {
      return NextResponse.json(
        {
          ok: false,
          error: "Please provide either speech audio or text check-in.",
        },
        { status: 400 }
      );
    }

    const patientId = await resolvePatientId(rawPatientIdentifier);

    const parts: Part[] = [];
    if (audioBase64) {
      parts.push({
        inlineData: {
          data: audioBase64,
          mimeType: audioMimeType,
        },
      });
    }
    parts.push({
      text: transcript
        ? `Patient check-in input: "${transcript}"`
        : "Listen carefully to the patient's Urdu/Roman-Urdu/English audio check-in and extract structured clinical state plus trilingual replies.",
    });

    const extracted = await generateStructuredJson<VoiceExtraction>({
      systemInstruction: `You are Agent 1 (Multilingual Voice Check-in Agent) for SehatSaathi caring for elderly chronic-care patients.
CRITICAL LANGUAGE SEPARATION RULES:
- transcript_urdu and agent_reply_urdu MUST be 100% pure Urdu script (اردو) with proper Pakistani phrasing so our Urdu TTS engine speaks naturally.
- transcript_roman and agent_reply_roman MUST be 100% conversational Roman Urdu.
- transcript_en and agent_reply_en MUST be 100% plain English (no Urdu/Roman words like "Abba Jan" or "dawai" — say "your medicine", "we have notified your family").
CLINICAL EXTRACTION:
- Phrases like "goli bhool gaya" / "dawai nahi li" / "missed dose" => meds_taken: false.
- If the patient only talks about feeling fine or unwell ("tabiyat theek nahi") WITHOUT mentioning skipping/forgetting medicine => keep meds_taken: true so non-med symptom logs do not falsely penalize medication adherence.
- Phrases like "sar chakrata hai" / "chakkar" => symptoms: ["dizziness"].
- Phrases like "seene mein dard" / "chest pain" / "saans phoolna" => symptoms: ["chest pain"] or ["shortness of breath"], severity: "high".
- If chest pain or severe distress is reported, agent_reply_* must calmly advise calling 1122 or going to Emergency immediately while notifying family.
- NEVER diagnose a disease or prescribe/change medication doses.`,
      contents: parts,
      responseSchema: VOICE_SCHEMA,
      temperature: 0.15,
    });

    const supabase = getSupabaseAdmin();

    const { data: checkin, error: checkinError } = await supabase
      .from("checkin_logs")
      .insert({
        patient_id: patientId,
        transcript_urdu: extracted.transcript_urdu,
        transcript_roman: extracted.transcript_roman,
        transcript_en: extracted.transcript_en,
        meds_taken: extracted.meds_taken,
        symptoms: extracted.symptoms,
        severity: extracted.severity,
        agent_reply_urdu: extracted.agent_reply_urdu,
        agent_reply_roman: extracted.agent_reply_roman,
        agent_reply_en: extracted.agent_reply_en,
      })
      .select("*")
      .single();

    if (checkinError || !checkin) {
      throw new Error(
        `Failed saving check-in log: ${checkinError?.message ?? "unknown error"}`
      );
    }

    const { error: eventError } = await supabase.from("agent_events").insert({
      patient_id: patientId,
      agent_name: "VoiceAgent",
      action_summary: `Processed voice check-in: meds_taken=${extracted.meds_taken}, severity=${extracted.severity}, symptoms=[${extracted.symptoms.join(", ") || "none"}].`,
      reasoning_json: {
        checkin_id: checkin.id,
        transcript_en: extracted.transcript_en,
        transcript_urdu: extracted.transcript_urdu,
        transcript_roman: extracted.transcript_roman,
        meds_taken: extracted.meds_taken,
        symptoms: extracted.symptoms,
        severity: extracted.severity,
      },
    });

    if (eventError) {
      throw new Error(`Failed logging VoiceAgent event: ${eventError.message}`);
    }

    // Compute immediate clinical risk deterministically so the parent's phone
    // gets the response in ~2-3s, while deep 14-day AI Triage + Escalation
    // runs asynchronously in Next.js after() for the caregiver dashboard.
    const immediateIsEmergency =
      extracted.severity === "high" &&
      extracted.symptoms.some((s) =>
        /chest|breath|faint|unconscious|seene|saans/i.test(s)
      );
    const immediateRiskLevel =
      extracted.severity === "high"
        ? "red"
        : extracted.severity === "moderate" || !extracted.meds_taken
          ? "amber"
          : "green";

    after(async () => {
      try {
        await runTriageAgent({
          patientId,
          triggerSource: "VoiceAgent",
        });
      } catch (triageErr) {
        console.warn(
          "Background TriageAgent after VoiceAgent failed:",
          formatAiErrorMessage(triageErr)
        );
      }
    });

    return NextResponse.json({
      ok: true,
      checkin,
      triage: {
        risk_level: immediateRiskLevel,
        is_emergency: immediateIsEmergency,
        reason: extracted.agent_reply_en,
        reason_ur: extracted.agent_reply_urdu,
        reason_roman: extracted.agent_reply_roman,
        clinical_patterns: extracted.symptoms,
        caregiver_guidance: extracted.agent_reply_en,
        guardrail_note: null,
        escalation: null,
      },
    });
  } catch (error) {
    console.error("VoiceAgent error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: formatAiErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
