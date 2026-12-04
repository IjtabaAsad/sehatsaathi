import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { MedicationItem } from "@/lib/types";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as {
      target_systolic?: number;
      target_diastolic?: number;
      target_sugar_max?: number;
      preferred_lang?: "en" | "ur" | "roman";
      voice_persona?: "Kore" | "Charon";
      medications_json?: MedicationItem[];
    };

    const updates: Record<string, unknown> = {};
    if (typeof body.target_systolic === "number" && body.target_systolic >= 90) {
      updates.target_systolic = Math.round(body.target_systolic);
    }
    if (typeof body.target_diastolic === "number" && body.target_diastolic >= 50) {
      updates.target_diastolic = Math.round(body.target_diastolic);
    }
    if (typeof body.target_sugar_max === "number" && body.target_sugar_max >= 100) {
      updates.target_sugar_max = Math.round(body.target_sugar_max);
    }
    if (
      body.preferred_lang === "en" ||
      body.preferred_lang === "ur" ||
      body.preferred_lang === "roman"
    ) {
      updates.preferred_lang = body.preferred_lang;
    }
    if (body.voice_persona === "Kore" || body.voice_persona === "Charon") {
      updates.voice_persona = body.voice_persona;
    }
    if (Array.isArray(body.medications_json)) {
      updates.medications_json = body.medications_json;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { ok: false, error: "No valid patient threshold fields provided." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("patients")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed updating patient targets");
    }

    return NextResponse.json({ ok: true, patient: data });
  } catch (error) {
    console.error("Patient update error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = getSupabaseAdmin();

    // Clean child telemetry rows first so parent deletion succeeds regardless of FK cascade setup.
    const childDeletes = await Promise.all([
      supabase.from("medication_logs").delete().eq("patient_id", id),
      supabase.from("vitals_logs").delete().eq("patient_id", id),
      supabase.from("checkin_logs").delete().eq("patient_id", id),
      supabase.from("agent_events").delete().eq("patient_id", id),
      supabase.from("alerts").delete().eq("patient_id", id),
    ]);

    for (const res of childDeletes) {
      if (res.error) {
        throw new Error(res.error.message);
      }
    }

    const { error } = await supabase.from("patients").delete().eq("id", id);
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ ok: true, deletedId: id });
  } catch (error) {
    console.error("Patient delete error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
