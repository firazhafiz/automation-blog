"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Calendar,
  ListChecks,
  ListOrdered,
  ShieldAlert,
} from "lucide-react";
import {
  CATEGORY_META,
  SATUPERSEN_SERVICES,
  type ArticleCategory,
} from "@/lib/config/satupersen";
import type { TopicQueueRow, TopicStatus } from "@/lib/db/types";

interface TopicQueueClientProps {
  topics: TopicQueueRow[];
}

type StatusFilter = "all" | "queued" | "completed" | "held";

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Semua Status" },
  { value: "queued", label: "Menunggu" },
  { value: "completed", label: "Selesai" },
  { value: "held", label: "Ditahan / Dilewati" },
];

function sanitizeDisplayText(text: string): string {
  return text.replace(/\s*\u2014\s*/g, " · ");
}

function formatTargetDate(dateStr: string | null): string | null {
  if (!dateStr) return null;
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(`${dateStr}T00:00:00+07:00`));
  } catch {
    return dateStr;
  }
}

function getStatusBadge(status: TopicStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "queued":
      return { label: "Menunggu", className: "badge-neutral" };
    case "processing":
      return {
        label: "Sedang Diproses",
        className: "rounded-full bg-[#fef08a] text-[#111318]",
      };
    case "completed":
      return { label: "Selesai", className: "badge-soft-green" };
    case "held":
      return { label: "Ditahan", className: "badge-soft-coral" };
    case "skipped_duplicate":
      return { label: "Duplikasi Dilewati", className: "badge-soft-coral" };
  }
}

function getServiceLabel(url: string): string {
  const found = SATUPERSEN_SERVICES.find((s) => s.url === url);
  return found ? found.name : "Layanan Satu Persen";
}

export function TopicQueueClient({ topics }: TopicQueueClientProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ArticleCategory>(
    "all"
  );

  const queuedNormal = useMemo(
    () =>
      topics.filter(
        (t) => t.status === "queued" && t.risk_level === "normal" && t.priority < 90
      ),
    [topics]
  );
  const completedCount = useMemo(
    () => topics.filter((t) => t.status === "completed").length,
    [topics]
  );
  const highRiskOrHeldCount = useMemo(
    () =>
      topics.filter(
        (t) => t.risk_level === "high_risk" || t.status === "held"
      ).length,
    [topics]
  );

  const nextScheduledTopic = queuedNormal[0] ?? null;

  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      if (
        statusFilter === "queued" &&
        t.status !== "queued" &&
        t.status !== "processing"
      ) {
        return false;
      }
      if (statusFilter === "completed" && t.status !== "completed") {
        return false;
      }
      if (
        statusFilter === "held" &&
        t.status !== "held" &&
        t.status !== "skipped_duplicate" &&
        t.risk_level !== "high_risk"
      ) {
        return false;
      }
      if (categoryFilter !== "all" && t.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [topics, statusFilter, categoryFilter]);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header Editorial Halaman Antrean */}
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
            Daftar topik yang dijadwalkan untuk ditulis secara bergilir beserta
            alasan editorialnya, dilengkapi penyaring otomatis untuk topik
            berisiko tinggi.
          </p>
        </div>

        <p className="text-xs font-semibold text-[#525866] tabular-nums">
          Total terdaftar: {topics.length} topik
        </p>
      </section>

      {/* 3 Kartu Ringkasan Antrean (Sejajar rata di satu garis) */}
      <section aria-label="Ringkasan antrean topik">
        <div className="grid gap-3.5 sm:gap-4 md:grid-cols-3">
          {/* Kartu 1: Kuning sorotan topik berikutnya */}
          <div className="snappy-summary-yellow flex flex-col p-4 sm:p-5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide uppercase opacity-80">
                Siap Diproses Berikutnya
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111318] text-[#facc15]">
                <ListOrdered className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 flex min-h-10 flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-3xl font-extrabold leading-none tracking-tight tabular-nums sm:text-4xl">
                {queuedNormal.length}
              </span>
              <span className="text-xs font-semibold opacity-85">
                Topik reguler menunggu
              </span>
            </div>

            <p className="mt-auto line-clamp-2 pt-4 text-xs font-semibold leading-relaxed">
              {nextScheduledTopic
                ? `Urutan teratas: ${nextScheduledTopic.title}`
                : "Antrean reguler kosong: sistem otomatis menyusun topik baru saat jadwal berjalan."}
            </p>
          </div>

          {/* Kartu 2: Selesai ditulis */}
          <div className="snappy-card flex flex-col p-4 sm:p-5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-[#525866] uppercase">
                Sudah Selesai Ditulis
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f4f6] text-[#111318]">
                <ListChecks className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 flex min-h-10 flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-3xl font-extrabold leading-none tracking-tight text-[#111318] tabular-nums sm:text-4xl">
                {completedCount}
              </span>
              <span className="text-xs font-semibold text-[#525866]">
                Dari {topics.length} total topik
              </span>
            </div>

            <p className="mt-auto pt-4 text-xs leading-relaxed text-[#525866]">
              Topik yang selesai otomatis ditandai agar tidak pernah ditulis
              ulang.
            </p>
          </div>

          {/* Kartu 3: Penyaring Keamanan Kesehatan Mental */}
          <div className="snappy-card flex flex-col p-4 sm:p-5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-[#525866] uppercase">
                Penyaring Risiko Tinggi
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#fee2e2] text-[#991b1b]">
                <ShieldAlert className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 flex min-h-10 flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-3xl font-extrabold leading-none tracking-tight text-[#111318] tabular-nums sm:text-4xl">
                {highRiskOrHeldCount}
              </span>
              <span className="text-xs font-semibold text-[#525866]">
                Topik dalam pengawasan khusus
              </span>
            </div>

            <p className="mt-auto pt-4 text-xs leading-relaxed text-[#525866]">
              Topik bunuh diri atau menyakiti diri ditahan otomatis untuk
              tinjauan manusia dan tidak ditulis oleh AI.
            </p>
          </div>
        </div>
      </section>

      {/* Bar Filter Status & Kategori */}
      <section aria-label="Daftar topik antrean">
        {/* Filter Mobile (< sm): 2 dropdown rapi sejajar tanpa scrollbar */}
        <div className="grid grid-cols-2 gap-2.5 border-y border-[#e2e5ec] py-3.5 sm:hidden">
          <div>
            <label
              htmlFor="queue-status-mobile"
              className="block text-[10px] font-bold tracking-wider text-[#525866] uppercase"
            >
              Status
            </label>
            <select
              id="queue-status-mobile"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="mt-1 w-full rounded-none border border-[#d6dae4] bg-white px-2.5 py-2 text-xs font-semibold text-[#111318] focus:border-[#111318] focus:outline-none"
            >
              {STATUS_TABS.map((tab) => (
                <option key={tab.value} value={tab.value}>
                  {tab.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="queue-category-mobile"
              className="block text-[10px] font-bold tracking-wider text-[#525866] uppercase"
            >
              Kategori
            </label>
            <select
              id="queue-category-mobile"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as "all" | ArticleCategory)
              }
              className="mt-1 w-full rounded-none border border-[#d6dae4] bg-white px-2.5 py-2 text-xs font-semibold text-[#111318] focus:border-[#111318] focus:outline-none"
            >
              <option value="all">Semua Kategori</option>
              <option value="kesehatan_mental">Kesehatan Mental</option>
              <option value="pengembangan_diri">Pengembangan Diri</option>
              <option value="perusahaan">Perusahaan</option>
            </select>
          </div>
        </div>

        {/* Filter Desktop (sm+): pill tab asli 100% utuh */}
        <div className="hidden flex-col gap-3 border-y border-[#e2e5ec] py-3 sm:flex lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter status topik"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.value)}
                  className={`cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111318] ${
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

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: "all", label: "Semua Kategori" },
                { value: "kesehatan_mental", label: "Kesehatan Mental" },
                { value: "pengembangan_diri", label: "Pengembangan Diri" },
                { value: "perusahaan", label: "Perusahaan" },
              ] as const
            ).map((cat) => {
              const active = categoryFilter === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategoryFilter(cat.value)}
                  className={`cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111318] ${
                    active
                      ? "bg-[#facc15] text-[#111318]"
                      : "bg-transparent text-[#525866] hover:text-[#111318]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Daftar Editorial Terbuka di Atas Kanvas */}
        {filteredTopics.length === 0 ? (
          <div className="border-b border-[#dde1ea] px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#111318]">
              Tidak ada topik yang cocok dengan filter ini.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setCategoryFilter("all");
              }}
              className="btn-ghost mt-3 cursor-pointer text-xs underline underline-offset-4"
            >
              Tampilkan semua topik
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#dde1ea] border-b border-[#dde1ea]">
            {filteredTopics.map((topic) => {
              const catMeta = CATEGORY_META[topic.category];
              const badge = getStatusBadge(topic.status);
              const isHighRisk = topic.risk_level === "high_risk";
              const isNextUp = nextScheduledTopic?.id === topic.id;
              const targetDateLabel = formatTargetDate(topic.scheduled_for);

              return (
                <article
                  key={topic.id}
                  className="grid gap-4 py-6 sm:gap-5 sm:py-7 lg:grid-cols-12 lg:items-start"
                >
                  {/* Kolom Kiri: Prioritas / Pengawasan Khusus, Kategori, & Status */}
                  <div className="lg:col-span-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-col lg:items-start lg:gap-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-xs font-extrabold tracking-wider tabular-nums ${
                            isHighRisk ? "text-[#991b1b]" : "text-[#525866]"
                          }`}
                        >
                          {isHighRisk
                            ? "PENGAWASAN KHUSUS"
                            : `PRIORITAS #${topic.priority}`}
                        </span>
                        {isNextUp && (
                          <span className="rounded-full bg-[#facc15] px-2.5 py-0.5 text-[11px] font-bold text-[#111318]">
                            Berikutnya
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 lg:mt-3 lg:gap-2">
                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {isHighRisk && (
                          <span className="badge-soft-coral inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold">
                            <ShieldAlert className="h-3 w-3" />
                            Risiko Tinggi
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 lg:mt-2 lg:block">
                      <p className="text-[11px] font-bold tracking-wider text-[#111318] uppercase lg:text-xs">
                        {catMeta.label}
                      </p>

                      {targetDateLabel && (
                        <p className="inline-flex items-center gap-1.5 text-xs text-[#525866] lg:mt-3">
                          <Calendar className="h-3.5 w-3.5 text-[#111318]" />
                          <span>Target: {targetDateLabel}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Kolom Kanan: Judul, Alasan Dipilih, & Detail Editorial */}
                  <div className="space-y-4 lg:col-span-9 lg:space-y-3.5">
                    <h2 className="text-lg font-extrabold leading-snug tracking-tight text-[#111318] sm:text-xl">
                      {sanitizeDisplayText(topic.title)}
                    </h2>

                    {/* Peringatan Safety Gate khusus topik risiko tinggi */}
                    {isHighRisk && (
                      <div className="flex items-start gap-2.5 border-l-4 border-[#b91c1c] bg-[#fef2f2] px-4 py-3 text-xs text-[#7f1d1d]">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c]" />
                        <div>
                          <p className="font-bold text-[#991b1b]">
                            Contoh Pengujian Penyaring Keamanan Kesehatan Mental
                          </p>
                          <p className="mt-0.5 leading-relaxed">
                            {topic.hold_reason
                              ? sanitizeDisplayText(topic.hold_reason)
                              : "Topik ini sengaja disiapkan sebagai uji penyaring keamanan (krisis/menyakiti diri). Jadwal harian otomatis melewatinya dan sistem menahannya untuk tinjauan manusia sehingga tidak akan ditulis oleh AI."}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Alasan topik dipilih (inti persyaratan PDF) */}
                    <div className="border-l-4 border-[#facc15] bg-[#f5f6f8] px-4 py-3">
                      <p className="text-[11px] font-bold tracking-wider text-[#111318] uppercase">
                        Alasan Topik Dipilih
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[#1f2430]">
                        {sanitizeDisplayText(topic.reason_selected)}
                      </p>
                    </div>

                    {/* Metadata kata kunci, tujuan pencarian, & layanan tujuan */}
                    <div className="grid gap-3 border-t border-[#eceef2] pt-3 text-xs text-[#525866] sm:grid-cols-3 sm:border-t-0 sm:pt-1">
                      <div>
                        <p className="font-bold text-[#111318]">
                          Kata Kunci Utama
                        </p>
                        <p className="mt-0.5">{topic.primary_keyword}</p>
                      </div>

                      <div>
                        <p className="font-bold text-[#111318]">
                          Tujuan Pencarian Pembaca
                        </p>
                        <p className="mt-0.5 leading-relaxed">
                          {sanitizeDisplayText(topic.search_intent)}
                        </p>
                      </div>

                      <div>
                        <p className="font-bold text-[#111318]">
                          Layanan Relevan Satu Persen
                        </p>
                        <a
                          href={topic.target_service_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#111318] decoration-[#facc15] decoration-2 underline-offset-4 hover:underline"
                        >
                          <span>{getServiceLabel(topic.target_service_url)}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>

                    {topic.duplicate_of_url && (
                      <p className="text-xs text-[#991b1b]">
                        Dilewati karena mirip dengan artikel yang sudah terbit:{" "}
                        <a
                          href={topic.duplicate_of_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          {topic.duplicate_of_url}
                        </a>
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
