import { NextResponse, after } from "next/server";
import { runTriageAgent } from "@/lib/agents/triage";
import { resolvePatientId } from "@/lib/clinical";
import { formatAiErrorMessage } from "@/lib/gemini";
import { getSupabaseAdmin } from "@/lib/supabase";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      patientId?: string;
      type?: "bp" | "sugar";
      systolic?: number | string | null;
      diastolic?: number | string | null;
      sugar_mg_dl?: number | string | null;
      source?: "manual" | "caregiver";
    };

    const vitalType = body.type;
    if (vitalType !== "bp" && vitalType !== "sugar") {
      return NextResponse.json(
        { ok: false, error: "Reading type must be 'bp' or 'sugar'." },
        { status: 400 }
      );
    }

    let systolic: number | null = null;
    let diastolic: number | null = null;
    let sugarMgDl: number | null = null;

    if (vitalType === "bp") {
      systolic = Number(body.systolic);
      diastolic = Number(body.diastolic);
      if (
        !Number.isFinite(systolic) ||
        !Number.isFinite(diastolic) ||
        systolic < 50 ||
        systolic > 280 ||
        diastolic < 30 ||
        diastolic > 180 ||
        systolic <= diastolic
      ) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Please enter valid BP numbers (e.g., 130/82 mmHg).",
          },
          { status: 400 }
        );
      }
      systolic = Math.round(systolic);
      diastolic = Math.round(diastolic);
    } else {
      sugarMgDl = Number(body.sugar_mg_dl);
      if (
        !Number.isFinite(sugarMgDl) ||
        sugarMgDl < 20 ||
        sugarMgDl > 900
      ) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Please enter a valid blood sugar value between 20 and 900 mg/dL.",
          },
          { status: 400 }
        );
      }
      sugarMgDl = Math.round(sugarMgDl);
    }

    const patientId = await resolvePatientId(body.patientId);
    const supabase = getSupabaseAdmin();

    const { data: vital, error: vitalError } = await supabase
      .from("vitals_logs")
      .insert({
        patient_id: patientId,
        type: vitalType,
        systolic,
        diastolic,
        sugar_mg_dl: sugarMgDl,
        source: "manual",
      })
      .select("*")
      .single();

    if (vitalError || !vital) {
      throw new Error(
        `Failed saving vitals log: ${vitalError?.message ?? "unknown error"}`
      );
    }

    const readingText =
      vitalType === "bp"
        ? `BP ${systolic}/${diastolic} mmHg`
        : `Blood Sugar ${sugarMgDl} mg/dL`;

    await supabase.from("agent_events").insert({
      patient_id: patientId,
      agent_name: "VisionAgent",
      action_summary: `Logged manual ${readingText} (${body.source === "caregiver" ? "Caregiver Portal" : "Parent App"}).`,
      reasoning_json: {
        vital_id: vital.id,
        device_type: vitalType,
        systolic,
        diastolic,
        sugar_mg_dl: sugarMgDl,
        source: "manual",
      },
    });

    const immediateIsEmergency =
      vitalType === "bp"
        ? (systolic ?? 0) >= 180 || (diastolic ?? 0) >= 120
        : (sugarMgDl ?? 0) >= 350 || (sugarMgDl ?? 100) < 55;

    const immediateRiskLevel = immediateIsEmergency
      ? "red"
      : vitalType === "bp" && ((systolic ?? 0) >= 160 || (diastolic ?? 0) >= 95)
        ? "red"
        : vitalType === "bp" &&
            ((systolic ?? 0) > 140 || (diastolic ?? 0) > 90)
          ? "amber"
          : vitalType === "sugar" && (sugarMgDl ?? 0) > 200
            ? "amber"
            : "green";

    after(async () => {
      try {
        await runTriageAgent({
          patientId,
          triggerSource: "ManualVitals",
        });
      } catch (triageErr) {
        console.warn(
          "Background TriageAgent after ManualVitals failed:",
          formatAiErrorMessage(triageErr)
        );
      }
    });

    const confirmationUr =
      vitalType === "bp"
        ? `آپ کا بلڈ پریشر ${systolic}/${diastolic} محفوظ ہو گیا ہے۔`
        : `آپ کی بلڈ شوگر ${sugarMgDl} محفوظ ہو گئی ہے۔`;

    const confirmationRoman =
      vitalType === "bp"
        ? `Aapka Blood Pressure ${systolic}/${diastolic} record ho gaya hai.`
        : `Aapki Blood Sugar ${sugarMgDl} mg/dL record ho gayi hai.`;

    const confirmationEn =
      vitalType === "bp"
        ? `Blood pressure ${systolic}/${diastolic} mmHg has been saved.`
        : `Blood sugar ${sugarMgDl} mg/dL has been saved.`;

    return NextResponse.json({
      ok: true,
      needs_retry: false,
      vital,
      confidence: "high" as const,
      confirmation_urdu: confirmationUr,
      confirmation_roman: confirmationRoman,
      confirmation_en: confirmationEn,
      triage: {
        risk_level: immediateRiskLevel,
        is_emergency: immediateIsEmergency,
      },
    });
  } catch (error) {
    console.error("Manual vitals error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: formatAiErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
