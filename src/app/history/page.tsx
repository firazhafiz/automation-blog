import type { Metadata } from "next";
import {
  RunHistoryClient,
  type EnrichedRunItem,
} from "@/components/history/RunHistoryClient";
import { listArticles } from "@/lib/db/articles";
import { getRunCostSummary, listRuns } from "@/lib/db/runs";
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

export default async function HistoryPage() {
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

  return (
    <div className="mx-auto max-w-9xl px-4 py-8 sm:px-20 sm:py-10">
      <RunHistoryClient runs={enrichedRuns} summary={summary} />
    </div>
  );
}
