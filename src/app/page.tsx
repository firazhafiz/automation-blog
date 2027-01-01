import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { AuditComparison } from "@/components/dashboard/AuditComparison";
import { ArticleGrid } from "@/components/dashboard/ArticleGrid";
import { PipelineRunner } from "@/components/dashboard/PipelineRunner";
import { StatsCards } from "@/components/dashboard/StatsCards";
import { HomeDynamicSkeleton } from "@/components/skeletons/PageSkeletons";
import { getDemoQuotaStatus } from "@/lib/auth/demo-guard";
import {
  getArticleStatsSummary,
  listArticles,
} from "@/lib/db/articles";
import { countCachedBlogPosts } from "@/lib/db/blog-cache";
import { getRunCostSummary } from "@/lib/db/runs";
import { listTopics } from "@/lib/db/topics";

export const dynamic = "force-dynamic";

async function HomeDynamicContent() {
  const [
    articles,
    articleStats,
    runStats,
    cachedBlogPosts,
    allTopics,
    initialQuota,
  ] = await Promise.all([
    listArticles(),
    getArticleStatsSummary(),
    getRunCostSummary(),
    countCachedBlogPosts(),
    listTopics(),
    getDemoQuotaStatus(),
  ]);

  const queuedTopics = allTopics.filter(
    (t) => t.status === "queued" && t.priority < 90
  );

  return (
    <>
      {/* 1. Ringkasan KPI */}
      <StatsCards
        articleStats={articleStats}
        runStats={runStats}
        cachedBlogPosts={cachedBlogPosts}
      />

      {/* 2. Daftar Artikel Jadi */}
      <ArticleGrid articles={articles} />

      {/* 3. Panel Jalankan Sekarang (beri ruang ekstra di HP agar tidak mepet artikel terakhir) */}
      <div className="pt-4 sm:pt-0">
        <PipelineRunner
          nextTopicTitle={queuedTopics[0]?.title ?? null}
          initialQuota={initialQuota}
        />
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-9xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-20 sm:py-10">
      {/* Header Editorial Ringkas (statis: langsung tampil instan tanpa menunggu database) */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#e2e5ec] pb-6 sm:pb-7 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase sm:text-xs">
            Ruang Editorial Harian Satu Persen
          </p>
          <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-[#111318] sm:text-4xl">
            Artikel blog siap ditinjau,{" "}
            <span className="yellow-marker">otomatis setiap hari.</span>
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#525866] sm:mt-3 sm:text-base">
            Setiap hari pukul 09.00 WIB sistem memilih topik relevan, memeriksa
            sumber rujukan aktif, menulis artikel lengkap, lalu menilainya
            sebelum siap ditinjau tim Satu Persen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[#525866]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#111318]" />
            Jadwal harian: 09.00 WIB
          </span>
          <Link
            href="/queue"
            className="btn-ghost text-xs text-[#111318] underline underline-offset-4"
          >
            <span>Lihat antrean topik</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Data dinamis Supabase di-stream via SSR Suspense dengan skeleton */}
      <Suspense fallback={<HomeDynamicSkeleton />}>
        <HomeDynamicContent />
      </Suspense>

      {/* 4. Perbandingan Standar Kualitas (statis: langsung tampil) */}
      <AuditComparison />
    </div>
  );
}
