import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const email = body.email?.trim().toLowerCase();
    const password = body.password;

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
    const publicClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false },
    });

    const { data: signInData, error: signInError } =
      await publicClient.auth.signInWithPassword({ email, password });

    if (signInError || !signInData.user) {
      return NextResponse.json(
        { ok: false, error: signInError?.message || "Invalid email or password." },
        { status: 401 }
      );
    }

    const admin = getSupabaseAdmin();
    let { data: caregiver } = await admin
      .from("caregivers")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    // Auto-create caregiver record if Supabase Auth user exists without a profile row
    if (!caregiver) {
      const meta = (signInData.user.user_metadata ?? {}) as {
        full_name?: string;
        phone?: string;
      };
      const { data: created } = await admin
        .from("caregivers")
        .upsert(
          {
            auth_user_id: signInData.user.id,
            full_name: meta.full_name?.trim() || email.split("@")[0] || "Caregiver",
            email,
            phone: meta.phone?.trim() || "+92 300 0000000",
            preferred_lang: "en",
          },
          { onConflict: "email" }
        )
        .select("*")
        .single();
      caregiver = created;
    }

    const response = NextResponse.json({
      ok: true,
      caregiver,
    });

    if (caregiver?.id) {
      response.cookies.set("sehat_caregiver_id", caregiver.id, {
        path: "/",
        httpOnly: false,
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch (error) {
    console.error("Caregiver login error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
