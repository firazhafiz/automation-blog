import { getSupabaseAdmin } from "./client";
import type {
  AutomationRunRow,
  RunStatus,
  StepLogEntry,
  TriggerType,
} from "./types";

export async function createRun(input: {
  trigger_type: TriggerType;
  model_name: string;
  topic_id?: string | null;
}): Promise<AutomationRunRow> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("automation_runs")
    .insert({
      trigger_type: input.trigger_type,
      model_name: input.model_name,
      topic_id: input.topic_id ?? null,
      status: "running",
      current_step: 0,
      step_logs: [],
      pipeline_state: {},
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(`Gagal membuat catatan run baru: ${error.message}`);
  }
  return data as AutomationRunRow;
}

export async function getRunById(id: string): Promise<AutomationRunRow | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("automation_runs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal mengambil data run (${id}): ${error.message}`);
  }
  return (data as AutomationRunRow | null) ?? null;
}

export async function listRuns(limit = 50): Promise<AutomationRunRow[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("automation_runs")
    .select("*")
    .order("started_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Gagal memuat riwayat automasi: ${error.message}`);
  }
  return (data ?? []) as AutomationRunRow[];
}

export type UpdateRunPatch = Partial<{
  status: RunStatus;
  topic_id: string | null;
  article_id: string | null;
  current_step: number;
  step_logs: StepLogEntry[];
  pipeline_state: Record<string, unknown>;
  error_message: string | null;
  input_tokens: number;
  output_tokens: number;
  grounding_queries: number;
  estimated_cost_usd: number;
  estimated_cost_idr: number;
  duration_ms: number;
  finished_at: string | null;
}>;

export async function updateRun(
  id: string,
  patch: UpdateRunPatch
): Promise<AutomationRunRow> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("automation_runs")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    throw new Error(`Gagal memperbarui run (${id}): ${error.message}`);
  }
  return data as AutomationRunRow;
}

export async function appendStepLog(
  runId: string,
  entry: StepLogEntry,
  extraPatch?: UpdateRunPatch
): Promise<AutomationRunRow> {
  const existing = await getRunById(runId);
  if (!existing) {
    throw new Error(`Run (${runId}) tidak ditemukan saat menambahkan log langkah.`);
  }
  const nextLogs = [...(existing.step_logs ?? []), entry];
  return updateRun(runId, {
    ...extraPatch,
    current_step: entry.step,
    step_logs: nextLogs,
  });
}

export async function recoverStaleRunningRuns(maxAgeMinutes = 5): Promise<{
  recoveredCount: number;
  recoveredRunIds: string[];
}> {
  const supabase = getSupabaseAdmin();
  const cutoffIso = new Date(Date.now() - maxAgeMinutes * 60_000).toISOString();

  const { data, error } = await supabase
    .from("automation_runs")
    .select("id, topic_id, current_step, updated_at")
    .eq("status", "running")
    .lt("updated_at", cutoffIso);

  if (error) {
    throw new Error(`Gagal memeriksa run yang macet (stale): ${error.message}`);
  }

  const staleRuns = (data ?? []) as {
    id: string;
    topic_id: string | null;
    current_step: number;
    updated_at: string;
  }[];

  const recoveredRunIds: string[] = [];
  const nowIso = new Date().toISOString();

  for (const run of staleRuns) {
    const stalledStep = Math.min(6, run.current_step + 1);
    const errMsg =
      run.current_step > 0
        ? `Timeout serverless: Tahap 1-${run.current_step} selesai, namun Tahap ${stalledStep} tidak selesai dalam batas waktu server (tidak ada pembaruan setelah ${maxAgeMinutes} menit). Topik dikembalikan ke antrean.`
        : `Timeout serverless: Tahap 1 tidak selesai dalam batas waktu server (tidak ada pembaruan setelah ${maxAgeMinutes} menit). Topik dikembalikan ke antrean.`;

    await updateRun(run.id, {
      status: "failed",
      error_message: errMsg,
      finished_at: nowIso,
    });

    if (run.topic_id) {
      await supabase
        .from("topic_queue")
        .update({ status: "queued" })
        .eq("id", run.topic_id)
        .eq("status", "processing");
    }

    recoveredRunIds.push(run.id);
  }

  return {
    recoveredCount: recoveredRunIds.length,
    recoveredRunIds,
  };
}

export async function hasSuccessfulScheduledRunToday(dateWib?: string): Promise<{
  exists: boolean;
  dateWib: string;
  runId?: string;
  articleId?: string | null;
}> {
  const targetDate =
    dateWib ??
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("automation_runs")
    .select("id, article_id, started_at, status")
    .eq("trigger_type", "scheduled")
    .eq("status", "success")
    .order("started_at", { ascending: false })
    .limit(15);

  if (error) {
    throw new Error(`Gagal mengecek idempotensi run terjadwal harian: ${error.message}`);
  }

  const rows = (data ?? []) as {
    id: string;
    article_id: string | null;
    started_at: string;
    status: string;
  }[];

  const match = rows.find((row) => {
    const rowWibDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(row.started_at));
    return rowWibDate === targetDate;
  });

  if (match) {
    return {
      exists: true,
      dateWib: targetDate,
      runId: match.id,
      articleId: match.article_id,
    };
  }

  return { exists: false, dateWib: targetDate };
}

export interface RunCostSummary {
  totalRuns: number;
  successRuns: number;
  heldRuns: number;
  failedRuns: number;
  scheduledRuns: number;
  avgCostIdr: number;
  avgCostUsd: number;
  avgDurationMs: number;
}

export async function getRunCostSummary(): Promise<RunCostSummary> {
  const runs = await listRuns(200);
  const completed = runs.filter((r) => r.status === "success");
  const avg = (nums: number[]) =>
    nums.length === 0 ? 0 : nums.reduce((a, b) => a + b, 0) / nums.length;

  return {
    totalRuns: runs.length,
    successRuns: completed.length,
    heldRuns: runs.filter((r) => r.status === "held").length,
    failedRuns: runs.filter((r) => r.status === "failed").length,
    scheduledRuns: runs.filter((r) => r.trigger_type === "scheduled").length,
    avgCostIdr: Math.round(avg(completed.map((r) => Number(r.estimated_cost_idr || 0)))),
    avgCostUsd: Number(
      avg(completed.map((r) => Number(r.estimated_cost_usd || 0))).toFixed(6)
    ),
    avgDurationMs: Math.round(avg(completed.map((r) => Number(r.duration_ms || 0)))),
  };
}
