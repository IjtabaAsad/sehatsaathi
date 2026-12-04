import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fullName?: string;
      phone?: string;
      email?: string;
      password?: string;
      preferredLang?: "en" | "ur" | "roman";
    };

    const fullName = body.fullName?.trim();
    const phone = body.phone?.trim();
    const email = body.email?.trim().toLowerCase();
    const password = body.password;
    const preferredLang = body.preferredLang ?? "en";

    if (!fullName || !phone || !email || !password || password.length < 6) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Full name, phone, valid email, and password (min 6 characters) are required.",
        },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();

    // Bypass email confirmation friction cleanly using admin createUser with email_confirm: true
    const { data: authData, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, phone },
      });

    if (authError || !authData.user) {
      return NextResponse.json(
        {
          ok: false,
          error: authError?.message || "Could not create caregiver user.",
        },
        { status: 400 }
      );
    }

    const { data: caregiver, error: cgError } = await admin
      .from("caregivers")
      .upsert(
        {
          auth_user_id: authData.user.id,
          full_name: fullName,
          email,
          phone,
          preferred_lang: preferredLang,
        },
        { onConflict: "email" }
      )
      .select("*")
      .single();

    if (cgError || !caregiver) {
      throw new Error(
        `Created auth user but failed saving caregiver profile: ${cgError?.message}`
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
    const publicClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false },
    });
    const { data: sessionData } = await publicClient.auth.signInWithPassword({
      email,
      password,
    });

    const response = NextResponse.json({
      ok: true,
      caregiver,
      access_token: sessionData.session?.access_token ?? null,
    });

    response.cookies.set("sehat_caregiver_id", caregiver.id, {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Caregiver register error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
