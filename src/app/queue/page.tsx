import { Suspense, cache } from "react";
import type { Metadata } from "next";
import { TopicQueueClient } from "@/components/queue/TopicQueueClient";
import { QueueDynamicSkeleton } from "@/components/skeletons/PageSkeletons";
import { recoverStaleRunningRuns } from "@/lib/db/runs";
import { listTopics } from "@/lib/db/topics";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Antrean Topik",
  description:
    "Daftar topik blog berikutnya beserta alasan pemilihan dan penyaring keamanan kesehatan mental di Satu Blog.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

const getTopicsCached = cache(async () => {
  try {
    await recoverStaleRunningRuns(5);
  } catch {
    // Tetap tampilkan antrean walau pemulihan run macet gagal sementara
  }
  return listTopics();
});

async function QueueTotalBadge() {
  const topics = await getTopicsCached();
  return (
    <p className="text-xs font-semibold text-[#525866] tabular-nums">
      Total terdaftar: {topics.length} topik
    </p>
  );
}

async function QueueDynamicContent() {
  const topics = await getTopicsCached();
  return <TopicQueueClient topics={topics} />;
}

export default function QueuePage() {
  return (
    <div className="mx-auto max-w-9xl px-4 py-6 sm:px-20 sm:py-10">
      <div className="space-y-8 sm:space-y-10">
        {/* Header Editorial Halaman Antrean (statis: langsung tampil instan) */}
        <section className="flex flex-col justify-between gap-4 border-b border-[#e2e5ec] pb-6 sm:pb-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase sm:text-xs">
              Perencanaan Redaksi Otomatis
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-[#111318] sm:text-4xl">
              Antrean Topik &amp;{" "}
              <span className="yellow-marker">Alasan Pemilihan</span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#525866] sm:mt-3 sm:text-base">
              Daftar topik yang dijadwalkan untuk ditulis secara bergilir
              beserta alasan editorialnya, dilengkapi penyaring otomatis untuk
              topik berisiko tinggi.
            </p>
          </div>

          <Suspense
            fallback={<div className="h-4 w-32 animate-pulse bg-[#eceef2]" />}
          >
            <QueueTotalBadge />
          </Suspense>
        </section>

        {/* Data dinamis Supabase di-stream via SSR Suspense dengan skeleton */}
        <Suspense fallback={<QueueDynamicSkeleton />}>
          <QueueDynamicContent />
        </Suspense>
      </div>
    </div>
  );
}
