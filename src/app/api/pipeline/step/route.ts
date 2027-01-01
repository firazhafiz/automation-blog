import { NextResponse } from "next/server";
import { z } from "zod";
import {
  consumeDemoQuota,
  extractDemoPassword,
  getDemoQuotaStatus,
  verifyDemoPassword,
} from "@/lib/auth/demo-guard";
import { recoverStaleRunningRuns } from "@/lib/db/runs";
import {
  executeSinglePipelineStep,
  startPipelineRun,
} from "@/lib/pipeline/orchestrator";
import {
  PIPELINE_STEPS,
  type PipelineStepNumber,
} from "@/lib/pipeline/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const stepRequestSchema = z.object({
  step: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
  ]),
  runId: z.string().uuid().optional(),
  topicId: z.string().uuid().optional(),
  password: z.string().optional(),
});

/**
 * GET /api/pipeline/step
 * Mengembalikan informasi sisa kuota harian tombol "Jalankan sekarang" dan daftar 6 langkah.
 */
export async function GET() {
  try {
    const quota = await getDemoQuotaStatus();
    return NextResponse.json({
      ok: true,
      quota,
      steps: PIPELINE_STEPS,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal memuat status kuota demo.",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/pipeline/step
 * Menjalankan 1 langkah pipeline (1..6) per panggilan agar bebas timeout serverless
 * dan memungkinkan UI menampilkan progres tiap langkah secara real-time.
 */
export async function POST(req: Request) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Body request harus berupa JSON valid." },
      { status: 400 }
    );
  }

  const parsed = stepRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Parameter request tidak valid.",
        details: parsed.error.issues.map((i) => i.message),
      },
      { status: 400 }
    );
  }

  const { step, topicId } = parsed.data;
  let { runId } = parsed.data;

  // 1. Wajib verifikasi password akses demo
  const password = extractDemoPassword(req, parsed.data.password);
  const auth = verifyDemoPassword(password);
  if (!auth.valid) {
    return NextResponse.json(
      { ok: false, error: auth.message ?? "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    let quota = await getDemoQuotaStatus();

    // 2. Untuk Langkah 1: pulihkan run macet >5 menit, cek batas kuota harian, dan buat run baru
    // (Kuota baru dicatat berkurang setelah artikel selesai dibuat & disimpan di Langkah 6)
    if (step === 1) {
      try {
        await recoverStaleRunningRuns(5);
      } catch {
        // Jangan gagalkan run baru bila pemulihan stale bermasalah
      }

      if (!quota.allowed) {
        return NextResponse.json(
          {
            ok: false,
            error: `Batas pemakaian demo harian (${quota.limit}×/hari WIB) sudah tercapai untuk mencegah kuota API habis. Coba lagi besok atau tinjau artikel yang sudah jadi.`,
            quota,
          },
          { status: 429 }
        );
      }

      const started = await startPipelineRun({
        triggerType: "manual",
        preferredTopicId: topicId,
      });
      runId = started.run.id;
    } else if (!runId) {
      return NextResponse.json(
        {
          ok: false,
          error: `Parameter runId wajib disertakan untuk menjalankan langkah ${step}.`,
        },
        { status: 400 }
      );
    }

    // 3. Eksekusi langkah tunggal
    const exec = await executeSinglePipelineStep({
      runId,
      step: step as PipelineStepNumber,
      preferredTopicId: step === 1 ? topicId : undefined,
    });

    const state = exec.result?.state;

    // 4. Catat 1 pemakaian kuota harian setelah artikel selesai dibuat & disimpan di Langkah 6
    if (
      step === 6 &&
      exec.ok &&
      exec.run.status === "success" &&
      Boolean(state?.savedArticleSlug)
    ) {
      quota = await consumeDemoQuota();
    }

    return NextResponse.json(
      {
        ok: exec.ok,
        runId: exec.run.id,
        step: exec.step,
        status: exec.status,
        message: exec.message,
        shouldStop: exec.shouldStop,
        nextStep: exec.nextStep,
        error: exec.error ?? null,
        quota,
        runSummary: {
          status: exec.run.status,
          currentStep: exec.run.current_step,
          durationMs: exec.run.duration_ms,
          inputTokens: exec.run.input_tokens,
          outputTokens: exec.run.output_tokens,
          estimatedCostUsd: Number(exec.run.estimated_cost_usd),
          estimatedCostIdr: exec.run.estimated_cost_idr,
          topicTitle: state?.topic?.title ?? null,
          topicCategory: state?.topic?.category ?? null,
          articleId: exec.run.article_id,
          articleSlug: state?.savedArticleSlug ?? null,
          stepLogs: exec.run.step_logs,
        },
      },
      { status: exec.ok ? 200 : 500 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan server saat menjalankan langkah pipeline.",
      },
      { status: 500 }
    );
  }
}
