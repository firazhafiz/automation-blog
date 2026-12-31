import {
  CalendarCheck2,
  Coins,
  FileCheck2,
  Sparkles,
} from "lucide-react";
import { formatIdr, formatUsd } from "@/lib/config/pricing";
import type { ArticleStatsSummary } from "@/lib/db/articles";
import type { RunCostSummary } from "@/lib/db/runs";

interface StatsCardsProps {
  articleStats: ArticleStatsSummary;
  runStats: RunCostSummary;
  cachedBlogPosts: number;
}

export function StatsCards({
  articleStats,
  runStats,
  cachedBlogPosts,
}: StatsCardsProps) {
  const avgAll =
    articleStats.readyCount > 0
      ? Math.round(
          (articleStats.avgSeoScore +
            articleStats.avgAeoScore +
            articleStats.avgGeoScore) /
            3
        )
      : 0;

  const scheduledDaysProgress = Math.min(3, articleStats.distinctScheduledDays);
  const monthlyEstimateIdr = runStats.avgCostIdr * 30;

  return (
    <section aria-label="Ringkasan hasil penulisan otomatis">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Kartu 1: Kotak utuh tajam beraksen kuning */}
        <div className="snappy-summary-yellow flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide uppercase opacity-80">
              Artikel Siap Ditinjau
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111318] text-[#facc15]">
              <FileCheck2 className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight tabular-nums">
                {articleStats.readyCount}
              </span>
              <span className="text-xs font-semibold opacity-80">
                Artikel · {articleStats.heldCount} Ditahan
              </span>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>Target jadwal 3 hari berbeda</span>
                <span className="tabular-nums">
                  {scheduledDaysProgress}/3 hari
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full bg-black/15">
                <div
                  className="h-full bg-[#111318] transition-all"
                  style={{ width: `${(scheduledDaysProgress / 3) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Kartu 2: Rata-Rata Nilai Kualitas */}
        <div className="snappy-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-[#525866] uppercase">
              Rata-Rata Nilai Kualitas
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f4f6] text-[#111318]">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-extrabold tracking-tight text-[#111318] tabular-nums">
                {avgAll}
              </span>
              <span className="text-sm font-semibold text-[#525866]">/100</span>
            </div>

            <p className="mt-4 text-xs font-medium text-[#525866] tabular-nums">
              SEO <strong className="text-[#111318]">{articleStats.avgSeoScore}</strong> ·
              AEO <strong className="text-[#111318]">{articleStats.avgAeoScore}</strong> ·
              GEO <strong className="text-[#111318]">{articleStats.avgGeoScore}</strong>
            </p>
          </div>
        </div>

        {/* Kartu 3: Jadwal & Cek Topik */}
        <div className="snappy-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-[#525866] uppercase">
              Jadwal & Cek Topik
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f4f6] text-[#111318]">
              <CalendarCheck2 className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight text-[#111318] tabular-nums">
                {runStats.successRuns}
              </span>
              <span className="text-xs font-semibold text-[#525866]">
                Berhasil · {articleStats.scheduledCount} Terjadwal
              </span>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#525866]">
              Terverifikasi terhadap{" "}
              <strong className="font-semibold text-[#111318] tabular-nums">
                {cachedBlogPosts.toLocaleString("id-ID")}
              </strong>{" "}
              artikel Satu Persen untuk mencegah duplikasi.
            </p>
          </div>
        </div>

        {/* Kartu 4: Perkiraan Biaya per Artikel */}
        <div className="snappy-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-[#525866] uppercase">
              Perkiraan Biaya / Artikel
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f4f6] text-[#111318]">
              <Coins className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight text-[#111318] tabular-nums">
                {formatIdr(runStats.avgCostIdr)}
              </span>
              <span className="text-xs font-medium text-[#525866] tabular-nums">
                {formatUsd(runStats.avgCostUsd)}
              </span>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#525866]">
              Estimasi 30 artikel per bulan:{" "}
              <strong className="font-semibold text-[#111318] tabular-nums">
                sekitar {formatIdr(monthlyEstimateIdr)}
              </strong>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
