import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { hasSuccessfulScheduledRunToday } from "@/lib/db/runs";
import { runFullPipeline } from "@/lib/pipeline/orchestrator";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function isAuthorizedCronRequest(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization") ?? "";

  if (cronSecret) {
    const expected = `Bearer ${cronSecret}`;
    return constantTimeEquals(authHeader, expected);
  }

  // Fallback aman jika CRON_SECRET belum ditambahkan di Vercel Env:
  // hanya izinkan pemicu resmi Vercel Cron (user-agent vercel-cron/1.0)
  // atau DEMO_RUN_PASSWORD via Bearer token.
  const ua = (req.headers.get("user-agent") ?? "").toLowerCase();
  if (ua.startsWith("vercel-cron/")) {
    return true;
  }

  const demoPassword = process.env.DEMO_RUN_PASSWORD?.trim();
  if (demoPassword && constantTimeEquals(authHeader, `Bearer ${demoPassword}`)) {
    return true;
  }

  return false;
}

async function handleScheduledCron(req: Request) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized cron invocation." },
      { status: 401 }
    );
  }

  try {
    // Daily Idempotency Guard: maksimal 1 artikel terjadwal sukses per tanggal WIB
    // agar Vercel Cron dan GitHub Actions Cron tidak pernah membuat artikel ganda.
    const existingToday = await hasSuccessfulScheduledRunToday();
    if (existingToday.exists) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: `Sudah ada 1 artikel terjadwal sukses pada ${existingToday.dateWib} WIB (runId=${existingToday.runId}).`,
        runId: existingToday.runId,
        articleId: existingToday.articleId,
      });
    }

    const result = await runFullPipeline({
      triggerType: "scheduled",
    });

    return NextResponse.json(
      {
        ok: result.status !== "failed",
        skipped: false,
        status: result.status,
        runId: result.run.id,
        articleSlug: result.articleSlug,
        durationMs: result.run.duration_ms,
        estimatedCostIdr: result.run.estimated_cost_idr,
        error: result.error,
      },
      { status: result.status === "failed" ? 500 : 200 }
    );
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

/**
 * GET /api/cron/daily — dipanggil otomatis oleh Vercel Cron sesuai jadwal di vercel.json.
 */
export async function GET(req: Request) {
  return handleScheduledCron(req);
}

/**
 * POST /api/cron/daily — mendukung scheduler eksternal (misal cron-job.org).
 */
export async function POST(req: Request) {
  return handleScheduledCron(req);
}
