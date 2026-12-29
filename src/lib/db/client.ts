import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/config/env";

let cachedClient: SupabaseClient | null = null;

/**
 * Mengembalikan Supabase client khusus sisi server menggunakan
 * SUPABASE_SERVICE_ROLE_KEY (melewati RLS dengan aman).
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseAdmin() hanya boleh dipanggil di sisi server.");
  }

  if (!cachedClient) {
    const { supabaseUrl, supabaseServiceRoleKey } = getSupabaseEnv();
    cachedClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return cachedClient;
}
