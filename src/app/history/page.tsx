import { Suspense, cache } from "react";
import type { Metadata } from "next";
import {
  RunHistoryClient,
  type EnrichedRunItem,
} from "@/components/history/RunHistoryClient";
import { HistoryDynamicSkeleton } from "@/components/skeletons/PageSkeletons";
import { listArticles } from "@/lib/db/articles";
import {
  getRunCostSummary,
  listRuns,
  recoverStaleRunningRuns,
} from "@/lib/db/runs";
import { listTopics } from "@/lib/db/topics";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Riwayat & Biaya",
  description:
    "Riwayat eksekusi penulisan otomatis dan manual, durasi, perkiraan biaya per artikel, serta catatan kendala di Satu Blog.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

const getHistoryDataCached = cache(async () => {
  try {
    await recoverStaleRunningRuns(5);
  } catch {
    // Tetap tampilkan riwayat walau pemulihan run macet gagal sementara
  }

  const [runs, summary, topics, articles] = await Promise.all([
    listRuns(50),
    getRunCostSummary(),
    listTopics(),
    listArticles(),
  ]);

  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const articleMap = new Map(articles.map((a) => [a.id, a]));

  const enrichedRuns: EnrichedRunItem[] = runs.map((run) => {
    const topic = run.topic_id ? topicMap.get(run.topic_id) : undefined;
    const article = run.article_id ? articleMap.get(run.article_id) : undefined;

    return {
      id: run.id,
      triggerType: run.trigger_type,
      status: run.status,
      currentStep: run.current_step,
      topicTitle: topic?.title ?? null,
      topicCategory: article?.category ?? topic?.category ?? null,
      articleSlug: article?.slug ?? null,
      articleTitle: article?.title ?? null,
      errorMessage: run.error_message,
      inputTokens: Number(run.input_tokens || 0),
      outputTokens: Number(run.output_tokens || 0),
      estimatedCostUsd: Number(run.estimated_cost_usd || 0),
      estimatedCostIdr: Number(run.estimated_cost_idr || 0),
      durationMs: Number(run.duration_ms || 0),
      startedAt: run.started_at,
      finishedAt: run.finished_at,
      stepLogs: Array.isArray(run.step_logs) ? run.step_logs : [],
    };
  });

  return { enrichedRuns, summary };
});

async function HistoryTotalBadge() {
  const { enrichedRuns } = await getHistoryDataCached();
  return (
    <p className="text-xs font-semibold text-[#525866] tabular-nums">
      Total tercatat: {enrichedRuns.length} proses
    </p>
  );
}

async function HistoryDynamicContent() {
  const { enrichedRuns, summary } = await getHistoryDataCached();
  return <RunHistoryClient runs={enrichedRuns} summary={summary} />;
}

export default function HistoryPage() {
  return (
    <div className="mx-auto max-w-9xl px-4 py-6 sm:px-20 sm:py-10">
      <div className="space-y-8 sm:space-y-10">
        {/* Header Editorial Halaman Riwayat & Biaya (statis: langsung tampil instan) */}
        <section className="flex flex-col justify-between gap-4 border-b border-[#e2e5ec] pb-6 sm:pb-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase sm:text-xs">
              Transparansi Operasional &amp; Biaya
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-[#111318] sm:text-4xl">
              Riwayat Proses &amp;{" "}
              <span className="yellow-marker">Perkiraan Biaya</span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#525866] sm:mt-3 sm:text-base">
              Catatan lengkap seluruh proses penulisan otomatis harian maupun
              uji manual, lengkap dengan durasi, perkiraan biaya per artikel,
              dan ringkasan kendala jika ada.
            </p>
          </div>

          <Suspense
            fallback={<div className="h-4 w-32 animate-pulse bg-[#eceef2]" />}
          >
            <HistoryTotalBadge />
          </Suspense>
        </section>

        {/* Data dinamis Supabase di-stream via SSR Suspense dengan skeleton */}
        <Suspense fallback={<HistoryDynamicSkeleton />}>
          <HistoryDynamicContent />
        </Suspense>
      </div>
    </div>
  );
}
