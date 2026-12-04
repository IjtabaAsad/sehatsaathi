import { NextResponse } from "next/server";
import { resolvePatientId } from "@/lib/clinical";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      patientId?: string;
      medId: string;
      medName: string;
      slot: "subah" | "dopahar" | "raat";
      taken: boolean;
    };

    if (!body.medId?.trim() || !body.medName?.trim()) {
      return NextResponse.json(
        { ok: false, error: "medId and medName are required." },
        { status: 400 }
      );
    }

    const patientId = await resolvePatientId(body.patientId);
    const doseDate = new Date().toISOString().slice(0, 10);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("medication_logs")
      .upsert(
        {
          patient_id: patientId,
          med_id: body.medId.trim(),
          med_name: body.medName.trim(),
          slot: body.slot,
          dose_date: doseDate,
          taken: Boolean(body.taken),
          taken_at: new Date().toISOString(),
        },
        { onConflict: "patient_id,med_id,dose_date" }
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed saving medication log: ${error?.message}`);
    }

    return NextResponse.json({
      ok: true,
      log: data,
    });
  } catch (error) {
    console.error("Med toggle error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
