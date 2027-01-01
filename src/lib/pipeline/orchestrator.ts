import { computeRunCost } from "@/lib/ai/cost";
import { getGeminiEnv } from "@/lib/config/env";
import {
  appendStepLog,
  createRun,
  getRunById,
  updateRun,
} from "@/lib/db/runs";
import { updateTopicStatus } from "@/lib/db/topics";
import type {
  AutomationRunRow,
  StepLogEntry,
  TriggerType,
} from "@/lib/db/types";
import { runStep1TopicAndSafety } from "./step1-topic-safety";
import { runStep2Deduplication } from "./step2-dedup";
import { runStep3Research } from "./step3-research";
import { runStep4Write } from "./step4-write";
import { runStep5Audit } from "./step5-audit";
import { runStep6Save } from "./step6-save";
import {
  createInitialPipelineState,
  PIPELINE_STEPS,
  type PipelineState,
  type PipelineStepNumber,
  type RunContext,
  type StepExecutionResult,
} from "./types";

function parsePipelineState(raw: Record<string, unknown> | null | undefined): PipelineState {
  if (!raw || typeof raw !== "object") {
    return createInitialPipelineState();
  }
  const initial = createInitialPipelineState();
  return {
    ...initial,
    ...(raw as Partial<PipelineState>),
    usage: {
      ...initial.usage,
      ...((raw.usage as Partial<PipelineState["usage"]>) ?? {}),
    },
  };
}

function getStepName(step: PipelineStepNumber): string {
  return PIPELINE_STEPS.find((s) => s.step === step)?.name ?? `Langkah ${step}`;
}

export interface StartRunResult {
  run: AutomationRunRow;
  modelName: string;
}

/**
 * Memulai satu sesi run baru di tabel automation_runs.
 */
export async function startPipelineRun(params: {
  triggerType: TriggerType;
  preferredTopicId?: string;
}): Promise<StartRunResult> {
  const { geminiModel } = getGeminiEnv();
  const run = await createRun({
    trigger_type: params.triggerType,
    model_name: geminiModel,
    topic_id: params.preferredTopicId ?? null,
  });

  const initialState = createInitialPipelineState();
  const updated = await updateRun(run.id, {
    pipeline_state: initialState as unknown as Record<string, unknown>,
  });

  return { run: updated, modelName: geminiModel };
}

export interface ExecuteStepResponse {
  ok: boolean;
  step: PipelineStepNumber;
  status: StepLogEntry["status"];
  message: string;
  shouldStop: boolean;
  nextStep: PipelineStepNumber | null;
  run: AutomationRunRow;
  result?: StepExecutionResult;
  error?: string;
}

/**
 * Menjalankan SATU langkah pipeline (1..6) berbasis state di Supabase.
 * Dipakai oleh endpoint `/api/pipeline/step` (agar tombol "Jalankan sekarang"
 * di Vercel bebas timeout & menampilkan progres live) sekaligus oleh full runner.
 */
export async function executeSinglePipelineStep(params: {
  runId: string;
  step: PipelineStepNumber;
  preferredTopicId?: string;
  excludeTopicIds?: string[];
}): Promise<ExecuteStepResponse> {
  const { runId, step, preferredTopicId, excludeTopicIds } = params;
  const run = await getRunById(runId);

  if (!run) {
    throw new Error(`Run (${runId}) tidak ditemukan di database.`);
  }

  if (run.status !== "running") {
    return {
      ok: false,
      step,
      status: "failed",
      message:
        run.error_message ||
        "Proses telah dihentikan sebelumnya sehingga tahap berikutnya dibatalkan.",
      shouldStop: true,
      nextStep: null,
      run,
      error:
        run.error_message ||
        "Proses telah dihentikan sebelumnya sehingga tahap berikutnya dibatalkan.",
    };
  }

  const prevState = parsePipelineState(run.pipeline_state);
  const startedAtMs = new Date(run.started_at).getTime();
  const stepStartMs = Date.now();

  const ctx: RunContext = {
    runId: run.id,
    triggerType: run.trigger_type,
    modelName: run.model_name,
    preferredTopicId,
    startedAtMs,
  };

  try {
    let result: StepExecutionResult;

    switch (step) {
      case 1:
        result = await runStep1TopicAndSafety(ctx, prevState, {
          excludeTopicIds,
        });
        break;
      case 2:
        result = await runStep2Deduplication(ctx, prevState);
        break;
      case 3:
        result = await runStep3Research(ctx, prevState);
        break;
      case 4:
        result = await runStep4Write(ctx, prevState);
        break;
      case 5:
        result = await runStep5Audit(ctx, prevState);
        break;
      case 6:
        result = await runStep6Save(ctx, prevState);
        break;
      default:
        throw new Error(`Nomor langkah pipeline tidak valid: ${String(step)}`);
    }

    const logEntry: StepLogEntry = {
      step: result.step,
      name: result.name,
      status: result.status,
      message: result.message,
      durationMs: result.durationMs,
      timestamp: new Date().toISOString(),
      meta: result.meta,
    };

    const cost = computeRunCost(result.state.usage, run.model_name);
    const totalDurationMs = Math.max(1, Date.now() - startedAtMs);

    const updatedRun = await appendStepLog(run.id, logEntry, {
      topic_id: result.state.topic?.id ?? run.topic_id,
      article_id: result.state.savedArticleId ?? run.article_id,
      pipeline_state: result.state as unknown as Record<string, unknown>,
      input_tokens: result.state.usage.inputTokens,
      output_tokens: result.state.usage.outputTokens,
      grounding_queries: result.state.usage.groundingQueries,
      estimated_cost_usd: cost.totalCostUsd,
      estimated_cost_idr: cost.totalCostIdr,
      duration_ms: totalDurationMs,
      ...(result.shouldStop
        ? {
            status: result.finalRunStatus ?? "held",
            finished_at: new Date().toISOString(),
          }
        : {}),
    });

    const nextStep =
      result.shouldStop || step >= 6
        ? null
        : ((step + 1) as PipelineStepNumber);

    return {
      ok: true,
      step,
      status: result.status,
      message: result.message,
      shouldStop: result.shouldStop,
      nextStep,
      run: updatedRun,
      result,
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : `Error tidak diketahui: ${String(err)}`;

    // Fault tolerance: kembalikan topik yang sedang 'processing' ke 'queued'
    // agar jadwal automasi keesokan harinya tetap berjalan bersih.
    if (prevState.topic?.id && prevState.topic.status === "processing") {
      try {
        await updateTopicStatus(prevState.topic.id, { status: "queued" });
      } catch {
        // Jangan timpa error utama jika pemulihan status gagal
      }
    }

    const failLog: StepLogEntry = {
      step,
      name: getStepName(step),
      status: "failed",
      message: errorMessage,
      durationMs: Date.now() - stepStartMs,
      timestamp: new Date().toISOString(),
    };

    const cost = computeRunCost(prevState.usage, run.model_name);
    const failedRun = await appendStepLog(run.id, failLog, {
      status: "failed",
      error_message: `[Langkah ${step} - ${getStepName(step)}] ${errorMessage}`,
      input_tokens: prevState.usage.inputTokens,
      output_tokens: prevState.usage.outputTokens,
      grounding_queries: prevState.usage.groundingQueries,
      estimated_cost_usd: cost.totalCostUsd,
      estimated_cost_idr: cost.totalCostIdr,
      duration_ms: Math.max(1, Date.now() - startedAtMs),
      finished_at: new Date().toISOString(),
    });

    return {
      ok: false,
      step,
      status: "failed",
      message: errorMessage,
      shouldStop: true,
      nextStep: null,
      run: failedRun,
      error: errorMessage,
    };
  }
}

export interface FullPipelineResult {
  run: AutomationRunRow;
  status: AutomationRunRow["status"];
  articleSlug: string | null;
  error: string | null;
}

/**
 * Menjalankan seluruh pipeline (Langkah 1 -> 6) secara penuh untuk
 * GitHub Actions Cron harian atau CLI test lokal.
 * Jika Step 2 menemukan topik duplikat pada mode otomatis, pipeline otomatis
 * melewati topik tersebut dan mencoba topik antrean berikutnya (maks 3×).
 */
export async function runFullPipeline(params: {
  triggerType: TriggerType;
  preferredTopicId?: string;
  onStepComplete?: (res: ExecuteStepResponse) => void;
}): Promise<FullPipelineResult> {
  const { run: initialRun } = await startPipelineRun({
    triggerType: params.triggerType,
    preferredTopicId: params.preferredTopicId,
  });

  let latestRun = initialRun;
  const skippedTopicIds: string[] = [];
  const maxDuplicateRetries = params.preferredTopicId ? 1 : 3;

  // Fase 1 & 2 (dengan auto-skip duplikat untuk mode terjadwal)
  for (let attempt = 1; attempt <= maxDuplicateRetries; attempt++) {
    const step1 = await executeSinglePipelineStep({
      runId: latestRun.id,
      step: 1,
      preferredTopicId: params.preferredTopicId,
      excludeTopicIds: skippedTopicIds,
    });
    latestRun = step1.run;
    params.onStepComplete?.(step1);

    if (!step1.ok || step1.shouldStop) {
      return {
        run: latestRun,
        status: latestRun.status,
        articleSlug: null,
        error: step1.error ?? null,
      };
    }

    const step2 = await executeSinglePipelineStep({
      runId: latestRun.id,
      step: 2,
    });
    latestRun = step2.run;
    params.onStepComplete?.(step2);

    if (!step2.ok) {
      return {
        run: latestRun,
        status: latestRun.status,
        articleSlug: null,
        error: step2.error ?? null,
      };
    }

    if (step2.status === "skipped" && !params.preferredTopicId && attempt < maxDuplicateRetries) {
      const skippedId = step1.result?.state.topic?.id;
      if (skippedId) skippedTopicIds.push(skippedId);
      // Kembalikan status run menjadi 'running' sebelum mencoba topik antrean berikutnya
      latestRun = await updateRun(latestRun.id, {
        status: "running",
        finished_at: null,
      });
      continue;
    }

    if (step2.shouldStop) {
      return {
        run: latestRun,
        status: latestRun.status,
        articleSlug: null,
        error: null,
      };
    }

    // Lolos Step 1 & Step 2 -> lanjut Step 3..6
    break;
  }

  for (const step of [3, 4, 5, 6] as const) {
    const stepRes = await executeSinglePipelineStep({
      runId: latestRun.id,
      step,
    });
    latestRun = stepRes.run;
    params.onStepComplete?.(stepRes);

    if (!stepRes.ok || stepRes.shouldStop) {
      const finalState = parsePipelineState(latestRun.pipeline_state);
      return {
        run: latestRun,
        status: latestRun.status,
        articleSlug: finalState.savedArticleSlug ?? null,
        error: stepRes.error ?? null,
      };
    }
  }

  const finalState = parsePipelineState(latestRun.pipeline_state);
  return {
    run: latestRun,
    status: latestRun.status,
    articleSlug: finalState.savedArticleSlug ?? null,
    error: null,
  };
}
