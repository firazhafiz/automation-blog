"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Clock } from "lucide-react";
import { resolveArticleHeroImage } from "@/lib/articles/hero-image";
import {
  CATEGORY_META,
  type ArticleCategory,
} from "@/lib/config/satupersen";
import type { ArticleRow, TriggerType } from "@/lib/db/types";

interface ArticleGridProps {
  articles: ArticleRow[];
}

type CategoryFilter = "all" | ArticleCategory;
type TriggerFilter = "all" | TriggerType;

const CATEGORY_TABS: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "kesehatan_mental", label: "Kesehatan Mental" },
  { value: "pengembangan_diri", label: "Pengembangan Diri" },
  { value: "perusahaan", label: "Perusahaan" },
];

function formatDateWib(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const PAGE_SIZE = 6;

export function ArticleGrid({ articles }: ArticleGridProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [triggerFilter, setTriggerFilter] = useState<TriggerFilter>("all");
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const filteredArticles = useMemo(() => {
    return articles.filter((art) => {
      if (categoryFilter !== "all" && art.category !== categoryFilter) {
        return false;
      }
      if (triggerFilter !== "all" && art.trigger_type !== triggerFilter) {
        return false;
      }
      return true;
    });
  }, [articles, categoryFilter, triggerFilter]);

  const visibleArticles = useMemo(
    () => filteredArticles.slice(0, visibleCount),
    [filteredArticles, visibleCount]
  );
  const remainingCount = Math.max(
    0,
    filteredArticles.length - visibleArticles.length
  );

  const handleCategoryChange = (next: CategoryFilter) => {
    setCategoryFilter(next);
    setVisibleCount(PAGE_SIZE);
  };

  const handleToggleScheduled = () => {
    setTriggerFilter((prev) => (prev === "scheduled" ? "all" : "scheduled"));
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <section aria-label="Daftar artikel jadi">
      {/* Judul bagian */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#111318] sm:text-2xl">
            Artikel Siap Ditinjau
          </h2>
          <p className="mt-1 text-xs text-[#525866] sm:text-sm">
            Pilih artikel untuk membaca isi lengkap, melihat rincian penilaian
            kualitas, atau mengunduh berkas artikel.
          </p>
        </div>

        <p className="text-xs font-semibold text-[#525866] tabular-nums">
          Menampilkan {visibleArticles.length} dari {filteredArticles.length}{" "}
          artikel
        </p>
      </div>

      {/* Bar filter satu baris penuh yang rapi dan seimbang */}
      <div className="mt-4 flex flex-col gap-2.5 border-y border-[#e2e5ec] py-3 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        {/* Kiri: Tab kategori (wrap rapi tanpa scrollbar abu-abu di HP) */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter kategori artikel"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = categoryFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleCategoryChange(tab.value)}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111318] focus-visible:ring-offset-1 ${
                  active
                    ? "bg-[#111318] text-white"
                    : "bg-transparent text-[#525866] hover:text-[#111318]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Kanan: Toggle jadwal otomatis */}
        <div className="flex items-center justify-between gap-3 border-t border-[#eceef2] pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
          <button
            type="button"
            onClick={handleToggleScheduled}
            aria-pressed={triggerFilter === "scheduled"}
            className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111318] focus-visible:ring-offset-1 ${
              triggerFilter === "scheduled"
                ? "bg-[#facc15] text-[#111318]"
                : "bg-transparent text-[#525866] hover:text-[#111318]"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Hanya Jadwal Otomatis</span>
          </button>
        </div>
      </div>

      {/* Grid artikel gaya editorial terbuka (tanpa bg putih dan tanpa border kotak) */}
      {filteredArticles.length === 0 ? (
        <div className="mt-8 border-y border-[#e2e5ec] px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#111318]">
            Belum ada artikel pada pilihan filter ini.
          </p>
          <p className="mt-1 text-xs text-[#525866]">
            Ubah pilihan filter di atas atau jalankan pembuatan artikel baru
            pada bagian di bawah.
          </p>
          {(categoryFilter !== "all" || triggerFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter("all");
                setTriggerFilter("all");
                setVisibleCount(PAGE_SIZE);
              }}
              className="btn-ghost mt-4 text-xs underline underline-offset-4"
            >
              Tampilkan semua artikel
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-y-8 sm:mt-7 sm:gap-x-7 sm:gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            {visibleArticles.map((article) => {
            const catMeta = CATEGORY_META[article.category];
            const isReady = article.status === "siap_ditinjau";
            const hero = resolveArticleHeroImage(article);

            return (
              <Link
                key={article.id}
                href={`/articles/${article.slug}`}
                className="group flex flex-col justify-between focus:outline-none"
              >
                <div>
                  {/* Foto sampul editorial 16:10 tajam langsung di atas kanvas */}
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#e5e7eb]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={hero.url}
                      alt={hero.alt}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="pt-4">
                    {/* Baris kategori & status */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold tracking-wider text-[#525866] uppercase">
                        {catMeta.shortLabel}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-semibold ${
                          isReady ? "badge-soft-green" : "badge-soft-coral"
                        }`}
                      >
                        {isReady ? "Siap Ditinjau" : "Ditahan"}
                      </span>
                    </div>

                    {/* Judul artikel */}
                    <h3 className="mt-2.5 text-lg font-extrabold leading-snug tracking-tight text-[#111318] decoration-[#facc15] decoration-2 underline-offset-4 group-hover:underline">
                      {article.title}
                    </h3>

                    {/* Cuplikan jawaban singkat */}
                    <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#525866]">
                      {article.direct_answer}
                    </p>
                  </div>
                </div>

                {/* Baris bawah tipis tanpa kotak */}
                <div className="mt-5 flex items-center justify-between border-t border-[#dde1ea] pt-3 text-xs text-[#525866] transition-colors group-hover:border-[#111318]">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateWib(article.published_at)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {article.reading_time_minutes} mnt
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 font-bold text-[#111318]">
                    Baca
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            );
            })}
          </div>

          {filteredArticles.length > PAGE_SIZE && (
            <div className="mt-8 flex flex-col items-center justify-center gap-2 border-t border-[#e2e5ec] pt-6 sm:flex-row sm:gap-4">
              {remainingCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="btn-pill-dark w-full cursor-pointer px-6 py-2.5 text-xs sm:w-auto sm:text-sm"
                >
                  <span>
                    Lihat Lebih Banyak (+{Math.min(PAGE_SIZE, remainingCount)}{" "}
                    artikel)
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setVisibleCount(PAGE_SIZE)}
                  className="btn-ghost cursor-pointer text-xs text-[#525866] underline underline-offset-4 hover:text-[#111318]"
                >
                  Tampilkan Lebih Ringkas
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
