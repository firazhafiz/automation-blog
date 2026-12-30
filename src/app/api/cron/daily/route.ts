import { timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import {
  getRunById,
  hasSuccessfulScheduledRunToday,
  recoverStaleRunningRuns,
  updateRun,
} from "@/lib/db/runs";
import {
  executeSinglePipelineStep,
  startPipelineRun,
} from "@/lib/pipeline/orchestrator";
import type { PipelineStepNumber } from "@/lib/pipeline/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function getInternalBearerSecret(): string | null {
  return (
    process.env.CRON_SECRET?.trim() ||
    process.env.DEMO_RUN_PASSWORD?.trim() ||
    null
  );
}

function isAuthorizedCronRequest(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization") ?? "";

  if (cronSecret && constantTimeEquals(authHeader, `Bearer ${cronSecret}`)) {
    return true;
  }

  const demoPassword = process.env.DEMO_RUN_PASSWORD?.trim();
  if (demoPassword && constantTimeEquals(authHeader, `Bearer ${demoPassword}`)) {
    return true;
  }

  if (!cronSecret) {
    const ua = (req.headers.get("user-agent") ?? "").toLowerCase();
    if (ua.startsWith("vercel-cron/")) {
      return true;
    }
  }

  return false;
}

async function dispatchStep(params: {
  origin: string;
  runId: string;
  step: PipelineStepNumber;
  skippedTopicIds?: string[];
  dupAttempt?: number;
}): Promise<void> {
  const secret = getInternalBearerSecret();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (secret) {
    headers.Authorization = `Bearer ${secret}`;
  }

  const qs = new URLSearchParams({
    runId: params.runId,
    step: String(params.step),
  });
  if (params.dupAttempt) {
    qs.set("dupAttempt", String(params.dupAttempt));
  }
  if (params.skippedTopicIds && params.skippedTopicIds.length > 0) {
    qs.set("exclude", params.skippedTopicIds.join(","));
  }

  const nextUrl = `${params.origin}/api/cron/daily?${qs.toString()}`;
  const res = await fetch(nextUrl, {
    method: "POST",
    headers,
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Gagal memicu estafet Langkah ${params.step} (${res.status}): ${body.slice(0, 200)}`
    );
  }
}

/**
 * Titik masuk utama Vercel Cron (`GET /api/cron/daily`):
 * - Menjalankan Stale-Run Auto-Recovery + Daily Idempotency Guard
 * - Membuat 1 run baru (`trigger_type: "scheduled"`)
 * - Menjalankan Langkah 1 lalu langsung mengoper ke estafet Langkah 2..6
 *   (tiap langkah mendapat jatah penuh 60 detik sendiri di Vercel Hobby).
 */
async function startScheduledRelay(origin: string, force: boolean) {
  const recovered = await recoverStaleRunningRuns(5);

  if (!force) {
    const existingToday = await hasSuccessfulScheduledRunToday();
    if (existingToday.exists) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        recoveredStaleRuns: recovered.recoveredCount,
        reason: `Sudah ada 1 artikel terjadwal sukses pada ${existingToday.dateWib} WIB (runId=${existingToday.runId}).`,
        runId: existingToday.runId,
        articleId: existingToday.articleId,
      });
    }
  }

  const { run: initialRun } = await startPipelineRun({
    triggerType: "scheduled",
  });

  const s1 = await executeSinglePipelineStep({
    runId: initialRun.id,
    step: 1,
  });

  if (!s1.ok || s1.shouldStop) {
    return NextResponse.json(
      {
        ok: s1.ok,
        step: 1,
        status: s1.run.status,
        runId: s1.run.id,
        message: s1.message,
        recoveredStaleRuns: recovered.recoveredCount,
      },
      { status: s1.ok ? 200 : 500 }
    );
  }

  // Oper ke Langkah 2 (mengembalikan 202 Accepted instan dalam ~50ms)
  await dispatchStep({
    origin,
    runId: s1.run.id,
    step: 2,
    dupAttempt: 1,
  });

  return NextResponse.json({
    ok: true,
    step: 1,
    dispatchedNextStep: 2,
    runId: s1.run.id,
    status: "relay_started",
    recoveredStaleRuns: recovered.recoveredCount,
  });
}

/**
 * Estafet 1 langkah per invocasi serverless (`POST /api/cron/daily?runId=...&step=1..6`).
 * Mengembalikan 202 Accepted instan lalu menjalankan langkah tunggal di dalam `after()`
 * dengan budget penuh 60 detik sehingga mustahil kena timeout Vercel Hobby.
 */
async function handleRelayStep(params: {
  origin: string;
  runId: string;
  step: PipelineStepNumber;
  dupAttempt: number;
  excludeTopicIds: string[];
}) {
  const { origin, runId, step, dupAttempt, excludeTopicIds } = params;
  const existing = await getRunById(runId);

  if (!existing) {
    return NextResponse.json(
      { ok: false, error: `Run (${runId}) tidak ditemukan untuk estafet Langkah ${step}.` },
      { status: 404 }
    );
  }

  after(async () => {
    try {
      const exec = await executeSinglePipelineStep({
        runId,
        step,
        excludeTopicIds: step === 1 ? excludeTopicIds : undefined,
      });

      if (!exec.ok) return;

      // Auto-skip duplikat di Langkah 2: coba topik berikutnya hingga 3×
      if (step === 2 && exec.status === "skipped" && dupAttempt < 3) {
        const skippedId = exec.result?.state.topic?.id;
        const nextExcluded = skippedId
          ? [...excludeTopicIds, skippedId]
          : excludeTopicIds;

        await updateRun(runId, {
          status: "running",
          finished_at: null,
        });

        await dispatchStep({
          origin,
          runId,
          step: 1,
          skippedTopicIds: nextExcluded,
          dupAttempt: dupAttempt + 1,
        });
        return;
      }

      if (exec.shouldStop || !exec.nextStep) {
        return;
      }

      await dispatchStep({
        origin,
        runId,
        step: exec.nextStep,
        skippedTopicIds: excludeTopicIds,
        dupAttempt,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await updateRun(runId, {
        status: "failed",
        error_message: `[Estafet Cron Langkah ${step}] ${msg}`,
        finished_at: new Date().toISOString(),
      }).catch(() => {});
    }
  });

  return NextResponse.json(
    { ok: true, accepted: true, runId, step },
    { status: 202 }
  );
}

function parseStepParam(raw: string | null): PipelineStepNumber | null {
  if (!raw) return null;
  const n = Number(raw);
  if (n >= 1 && n <= 6 && Number.isInteger(n)) {
    return n as PipelineStepNumber;
  }
  return null;
}

async function handleCronRequest(req: Request) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized cron invocation." },
      { status: 401 }
    );
  }

  try {
    const url = new URL(req.url);
    const origin = url.origin;
    const runId = url.searchParams.get("runId");
    const step = parseStepParam(url.searchParams.get("step"));
    const force = url.searchParams.get("force") === "true";

    if (runId && step) {
      const dupAttempt = Math.max(1, Number(url.searchParams.get("dupAttempt") ?? "1"));
      const excludeRaw = url.searchParams.get("exclude") ?? "";
      const excludeTopicIds = excludeRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      return await handleRelayStep({
        origin,
        runId,
        step,
        dupAttempt,
        excludeTopicIds,
      });
    }

    return await startScheduledRelay(origin, force);
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Terjadi error saat menjalankan cron harian.",
      },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return handleCronRequest(req);
}

export async function POST(req: Request) {
  return handleCronRequest(req);
}
