import { getSupabaseAdmin } from "./client";
import type { DemoRateLimitRow } from "./types";

function buildRateLimitId(clientKey: string, runDate: string): string {
  return `${clientKey}:${runDate}`;
}

export function getTodayWibDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function getDailyDemoUsage(
  clientKey = "global_demo",
  runDate = getTodayWibDateString()
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const id = buildRateLimitId(clientKey, runDate);
  const { data, error } = await supabase
    .from("demo_rate_limits")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal membaca batas pemakaian demo: ${error.message}`);
  }
  return (data as DemoRateLimitRow | null)?.run_count ?? 0;
}

export async function incrementDailyDemoUsage(
  clientKey = "global_demo",
  runDate = getTodayWibDateString()
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const id = buildRateLimitId(clientKey, runDate);
  const current = await getDailyDemoUsage(clientKey, runDate);
  const nextCount = current + 1;

  const { error } = await supabase.from("demo_rate_limits").upsert(
    {
      id,
      client_key: clientKey,
      run_date: runDate,
      run_count: nextCount,
    },
    { onConflict: "id" }
  );

  if (error) {
    throw new Error(`Gagal memperbarui batas pemakaian demo: ${error.message}`);
  }
  return nextCount;
}
