import { NextResponse } from "next/server";
import { runTriageAgent } from "@/lib/agents/triage";
import { DEMO_PATIENT_ID } from "@/lib/supabase";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    let patientId = DEMO_PATIENT_ID;
    let triggerSource = "manual_api";

    try {
      const body = (await request.json()) as {
        patientId?: string;
        triggerSource?: string;
      };
      if (body.patientId?.trim()) {
        patientId = body.patientId.trim();
      }
      if (body.triggerSource?.trim()) {
        triggerSource = body.triggerSource.trim();
      }
    } catch {
      // Allow empty POST body with default demo patientId
    }

    const triage = await runTriageAgent({ patientId, triggerSource });

    return NextResponse.json({
      ok: true,
      ...triage,
    });
  } catch (error) {
    console.error("TriageAgent error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
