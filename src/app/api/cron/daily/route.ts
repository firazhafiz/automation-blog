import { timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import {
  getRunById,
  hasSuccessfulScheduledRunToday,
  recoverStaleRunningRuns,
  updateRun,
} from "@/lib/db/runs";
import { updateTopicStatus } from "@/lib/db/topics";
import {
  executeSinglePipelineStep,
  startPipelineRun,
} from "@/lib/pipeline/orchestrator";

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

/**
 * Mengunci alamat tujuan estafet ke domain produksi publik agar panggilan
 * antar-fase tidak mengarah ke URL deployment internal yang berpotensi diblokir.
 */
function resolveProductionOrigin(reqUrl: URL): string {
  const explicitBase = process.env.APP_BASE_URL?.trim();
  if (explicitBase) {
    return explicitBase.replace(/\/+$/, "");
  }

  const vercelProdHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProdHost) {
    const cleanHost = vercelProdHost
      .replace(/^https?:\/\//i, "")
      .replace(/\/+$/, "");
    return `https://${cleanHost}`;
  }

  return reqUrl.origin;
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

async function dispatchPhase(
  origin: string,
  runId: string,
  phase: 2 | 3 | 4
): Promise<void> {
  const secret = getInternalBearerSecret();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (secret) {
    headers.Authorization = `Bearer ${secret}`;
  }

  const nextUrl = `${origin}/api/cron/daily?runId=${encodeURIComponent(runId)}&phase=${phase}`;
  const res = await fetch(nextUrl, {
    method: "POST",
    headers,
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Gagal memicu Fase ${phase} ke ${origin} (HTTP ${res.status}): ${body.slice(0, 200)}`
    );
  }
}

async function markRunAndTopicFailed(
  runId: string,
  phaseLabel: string,
  err: unknown,
  topicId?: string | null
): Promise<void> {
  const msg = err instanceof Error ? err.message : String(err);
  await updateRun(runId, {
    status: "failed",
    error_message: `[${phaseLabel}] ${msg}`,
    finished_at: new Date().toISOString(),
  }).catch(() => {});

  if (topicId) {
    await updateTopicStatus(topicId, { status: "queued" }).catch(() => {});
  }
}

/**
 * Arsitektur Estafet 4-Fase Seimbang (4 hop total, aman di bawah batas 5 hop
 * Vercel Edge `508 INFINITE_LOOP_DETECTED` sekaligus tiap tahap berat mendapat
 * jatah 60 detik sendiri):
 * - Fase 1: Recovery + Idempotency + Langkah 1 & 2 (~15-25s / 60s)
 * - Fase 2: Langkah 3 saja (Riset Sumber + Foto Sampul Unik, ~12-20s / 60s)
 * - Fase 3: Langkah 4 saja (Penulisan Artikel, ~12-18s / 60s)
 * - Fase 4: Langkah 5 (Audit & Auto-Revise) + Langkah 6 (Simpan) (~12-25s / 60s)
 */
async function runPhase1(origin: string, force: boolean) {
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

  let latestRun = initialRun;
  let activeTopicId: string | null = null;
  const skippedTopicIds: string[] = [];

  // Langkah 1 & 2 (auto-skip hingga 3x jika menemukan topik duplikat)
  for (let attempt = 1; attempt <= 3; attempt++) {
    const s1 = await executeSinglePipelineStep({
      runId: latestRun.id,
      step: 1,
      excludeTopicIds: skippedTopicIds,
    });
    latestRun = s1.run;
    activeTopicId = s1.result?.state.topic?.id ?? latestRun.topic_id ?? null;

    if (!s1.ok || s1.shouldStop) {
      return NextResponse.json(
        {
          ok: s1.ok,
          phase: 1,
          stoppedAtStep: 1,
          status: latestRun.status,
          runId: latestRun.id,
          message: s1.message,
          recoveredStaleRuns: recovered.recoveredCount,
        },
        { status: s1.ok ? 200 : 500 }
      );
    }

    const s2 = await executeSinglePipelineStep({
      runId: latestRun.id,
      step: 2,
    });
    latestRun = s2.run;
    if (!s2.ok) {
      return NextResponse.json(
        {
          ok: false,
          phase: 1,
          stoppedAtStep: 2,
          status: latestRun.status,
          runId: latestRun.id,
          error: s2.error,
        },
        { status: 500 }
      );
    }

    if (s2.status === "skipped" && attempt < 3) {
      const skippedId = s1.result?.state.topic?.id;
      if (skippedId) skippedTopicIds.push(skippedId);
      latestRun = await updateRun(latestRun.id, {
        status: "running",
        finished_at: null,
      });
      continue;
    }

    if (s2.shouldStop) {
      return NextResponse.json({
        ok: true,
        phase: 1,
        stoppedAtStep: 2,
        status: latestRun.status,
        runId: latestRun.id,
        message: s2.message,
      });
    }

    break;
  }

  // Oper ke Fase 2 (mengembalikan 202 Accepted instan)
  try {
    await dispatchPhase(origin, latestRun.id, 2);
  } catch (err) {
    await markRunAndTopicFailed(
      latestRun.id,
      "Fase 1 Cron -> Fase 2",
      err,
      activeTopicId
    );
    return NextResponse.json(
      {
        ok: false,
        phase: 1,
        runId: latestRun.id,
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    phase: 1,
    dispatchedNextPhase: 2,
    targetOrigin: origin,
    runId: latestRun.id,
    status: "chained_to_phase_2",
    recoveredStaleRuns: recovered.recoveredCount,
  });
}

/**
 * Fase 2 (jatah 60 detik sendiri via after()): Langkah 3 saja (Riset + Foto Sampul Unik) -> oper ke Fase 3.
 */
async function handlePhase2(origin: string, runId: string) {
  const existing = await getRunById(runId);
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: `Run (${runId}) tidak ditemukan untuk Fase 2.` },
      { status: 404 }
    );
  }

  after(async () => {
    try {
      const s3 = await executeSinglePipelineStep({ runId, step: 3 });
      if (!s3.ok || s3.shouldStop) return;

      await dispatchPhase(origin, runId, 3);
    } catch (err) {
      await markRunAndTopicFailed(
        runId,
        "Fase 2 Cron",
        err,
        existing.topic_id
      );
    }
  });

  return NextResponse.json(
    { ok: true, accepted: true, phase: 2, runId },
    { status: 202 }
  );
}

/**
 * Fase 3 (jatah 60 detik sendiri via after()): Langkah 4 saja (Penulisan Artikel) -> oper ke Fase 4.
 */
async function handlePhase3(origin: string, runId: string) {
  const existing = await getRunById(runId);
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: `Run (${runId}) tidak ditemukan untuk Fase 3.` },
      { status: 404 }
    );
  }

  after(async () => {
    try {
      const s4 = await executeSinglePipelineStep({ runId, step: 4 });
      if (!s4.ok || s4.shouldStop) return;

      await dispatchPhase(origin, runId, 4);
    } catch (err) {
      await markRunAndTopicFailed(
        runId,
        "Fase 3 Cron",
        err,
        existing.topic_id
      );
    }
  });

  return NextResponse.json(
    { ok: true, accepted: true, phase: 3, runId },
    { status: 202 }
  );
}

/**
 * Fase 4 (jatah 60 detik sendiri via after()): Langkah 5 (Audit & Auto-Revise) + Langkah 6 (Simpan).
 */
async function handlePhase4(runId: string) {
  const existing = await getRunById(runId);
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: `Run (${runId}) tidak ditemukan untuk Fase 4.` },
      { status: 404 }
    );
  }

  after(async () => {
    try {
      const s5 = await executeSinglePipelineStep({ runId, step: 5 });
      if (!s5.ok || s5.shouldStop) return;

      await executeSinglePipelineStep({ runId, step: 6 });
    } catch (err) {
      await markRunAndTopicFailed(
        runId,
        "Fase 4 Cron",
        err,
        existing.topic_id
      );
    }
  });

  return NextResponse.json(
    { ok: true, accepted: true, phase: 4, runId },
    { status: 202 }
  );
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
    const origin = resolveProductionOrigin(url);
    const phase = url.searchParams.get("phase");
    const runId = url.searchParams.get("runId");
    const force = url.searchParams.get("force") === "true";

    if (phase === "2" && runId) {
      return await handlePhase2(origin, runId);
    }
    if (phase === "3" && runId) {
      return await handlePhase3(origin, runId);
    }
    if (phase === "4" && runId) {
      return await handlePhase4(runId);
    }

    return await runPhase1(origin, force);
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
