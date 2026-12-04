import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const DEVICE_PHOTOS_BUCKET = "device-photos";
export const DEMO_CAREGIVER_ID = "22222222-2222-4222-8222-222222222222";
export const DEMO_PATIENT_ID = "11111111-1111-4111-8111-111111111111";
export const DEMO_PATIENT_2_ID = "33333333-3333-4333-8333-333333333333";

let cachedAdminClient: SupabaseClient | null = null;

/**
 * Returns a server-only Supabase admin client using the service role key.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (cachedAdminClient) {
    return cachedAdminClient;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment variables."
    );
  }

  cachedAdminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedAdminClient;
}
