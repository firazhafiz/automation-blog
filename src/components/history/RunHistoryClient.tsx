"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  FileText,
  History,
  ShieldAlert,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";
import { formatIdr, formatUsd } from "@/lib/config/pricing";
import {
  CATEGORY_META,
  type ArticleCategory,
} from "@/lib/config/satupersen";
import type { RunCostSummary } from "@/lib/db/runs";
import type {
  RunStatus,
  StepLogEntry,
  TriggerType,
} from "@/lib/db/types";

export interface EnrichedRunItem {
  id: string;
  triggerType: TriggerType;
  status: RunStatus;
  currentStep: number;
  topicTitle: string | null;
  topicCategory: ArticleCategory | null;
  articleSlug: string | null;
  articleTitle: string | null;
  errorMessage: string | null;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  estimatedCostIdr: number;
  durationMs: number;
  startedAt: string;
  finishedAt: string | null;
  stepLogs: StepLogEntry[];
}

interface RunHistoryClientProps {
  runs: EnrichedRunItem[];
  summary: RunCostSummary;
}

type TriggerFilter = "all" | TriggerType;
type StatusFilter = "all" | "success" | "held" | "failed";

function sanitizeDisplayText(text: string): string {
  return text.replace(/\s*\u2014\s*/g, " · ");
}

/**
 * Menerjemahkan pesan kendala server menjadi ringkasan editorial yang mudah
 * dipahami pembaca non-teknis, sementara pesan asli tetap tersedia di sidebar rincian.
 */
function formatFriendlyErrorSummary(rawError: string, currentStep: number): string {
  const lower = rawError.toLowerCase();
  if (
    lower.includes("infinite_loop") ||
    lower.includes("508") ||
    lower.includes("estafet")
  ) {
    return `Rangkaian antar tahap terhenti sementara pada Tahap ${currentStep}; topik tetap aman di antrean untuk diproses kembali.`;
  }
  if (
    lower.includes("timeout") ||
    lower.includes("melebihi batas waktu") ||
    lower.includes("abort")
  ) {
    return `Proses melebihi batas waktu server di Tahap ${currentStep}; topik otomatis dikembalikan ke antrean.`;
  }
  if (lower.includes("429") || lower.includes("quota") || lower.includes("kuota")) {
    return "Batas pemakaian layanan AI harian sementara tercapai; proses akan dilanjutkan pada jadwal berikutnya.";
  }
  if (lower.includes("risiko tinggi") || lower.includes("safety")) {
    return "Topik berisiko tinggi ditahan otomatis oleh penyaring keamanan untuk tinjauan manusia.";
  }
  return `Proses berhenti pada Tahap ${currentStep} karena kendala sementara; rincian lengkap tersedia pada panel rincian.`;
}

function formatDateTimeWib(iso: string | null): string {
  if (!iso) return "-";
  try {
    const datePart = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
    const timePart = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
    return `${datePart} · ${timePart} WIB`;
  } catch {
    return iso;
  }
}

function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return "-";
  if (ms < 60_000) {
    return `${(ms / 1000).toFixed(1)} dtk`;
  }
  const mins = Math.floor(ms / 60_000);
  const secs = Math.round((ms % 60_000) / 1000);
  return `${mins} mnt ${secs} dtk`;
}

function getRunStatusMeta(status: RunStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "success":
      return { label: "Berhasil", className: "badge-soft-green" };
    case "held":
      return { label: "Ditahan", className: "badge-soft-coral" };
    case "failed":
      return { label: "Gagal", className: "badge-soft-coral" };
    case "running":
      return {
        label: "Berjalan",
        className: "rounded-full bg-[#fef08a] text-[#111318]",
      };
  }
}

export function RunHistoryClient({ runs, summary }: RunHistoryClientProps) {
  const [triggerFilter, setTriggerFilter] = useState<TriggerFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [displayedRun, setDisplayedRun] = useState<EnrichedRunItem | null>(null);
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [showRawError, setShowRawError] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openRunDrawer = useCallback((run: EnrichedRunItem) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setShowRawError(false);
    setDisplayedRun(run);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setIsDrawerVisible(true);
      });
    });
  }, []);

  const closeRunDrawer = useCallback(() => {
    setIsDrawerVisible(false);
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      setDisplayedRun(null);
      setShowRawError(false);
      closeTimerRef.current = null;
    }, 300);
  }, []);

  useEffect(() => {
    if (!displayedRun) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRunDrawer();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [displayedRun, closeRunDrawer]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const scheduledSuccessCount = useMemo(
    () =>
      runs.filter(
        (r) => r.triggerType === "scheduled" && r.status === "success"
      ).length,
    [runs]
  );

  const manualSuccessCount = useMemo(
    () =>
      runs.filter((r) => r.triggerType === "manual" && r.status === "success")
        .length,
    [runs]
  );

  const totalCostIdr = useMemo(
    () => runs.reduce((acc, r) => acc + r.estimatedCostIdr, 0),
    [runs]
  );

  const monthlyEstimateIdr = summary.avgCostIdr * 30;
  const monthlyEstimateUsd = Number((summary.avgCostUsd * 30).toFixed(4));

  const filteredRuns = useMemo(() => {
    return runs.filter((run) => {
      if (triggerFilter !== "all" && run.triggerType !== triggerFilter) {
        return false;
      }
      if (statusFilter !== "all" && run.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [runs, triggerFilter, statusFilter]);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header Editorial Halaman Riwayat & Biaya */}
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
            Catatan lengkap seluruh proses penulisan otomatis harian maupun uji
            manual, lengkap dengan durasi, perkiraan biaya per artikel, dan
            ringkasan kendala jika ada.
          </p>
        </div>

        <p className="text-xs font-semibold text-[#525866] tabular-nums">
          Total tercatat: {runs.length} proses
        </p>
      </section>

      {/* 4 Kartu Ringkasan Operasional & Biaya (Sejajar rata di satu garis) */}
      <section aria-label="Ringkasan biaya dan performa proses">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {/* Kartu 1: Kuning sorotan keberhasilan */}
          <div className="snappy-summary-yellow flex flex-col p-4 sm:p-5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide uppercase opacity-80">
                Proses Berhasil
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111318] text-[#facc15]">
                <History className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 flex min-h-10 flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-3xl font-extrabold leading-none tracking-tight tabular-nums sm:text-4xl">
                {summary.successRuns}
              </span>
              <span className="text-xs font-semibold opacity-85">
                Berhasil · {summary.failedRuns} Gagal
              </span>
            </div>

            <p className="mt-auto pt-4 text-xs font-semibold">
              {scheduledSuccessCount} Jadwal otomatis · {manualSuccessCount}{" "}
              Manual
            </p>
          </div>

          {/* Kartu 2: Rata-rata Biaya per Artikel */}
          <div className="snappy-card flex flex-col p-4 sm:p-5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-[#525866] uppercase">
                Rata-Rata / Artikel
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f4f6] text-[#111318]">
                <Coins className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 flex min-h-10 flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-2xl font-extrabold leading-none tracking-tight text-[#111318] tabular-nums sm:text-3xl">
                {formatIdr(summary.avgCostIdr)}
              </span>
              <span className="text-xs font-medium text-[#525866] tabular-nums">
                {formatUsd(summary.avgCostUsd)}
              </span>
            </div>

            <p className="mt-auto pt-4 text-xs leading-relaxed text-[#525866]">
              Akumulasi seluruh proses:{" "}
              <strong className="font-semibold text-[#111318] tabular-nums">
                {formatIdr(totalCostIdr)}
              </strong>
            </p>
          </div>

          {/* Kartu 3: Proyeksi 30 Artikel / Bulan */}
          <div className="snappy-card flex flex-col p-4 sm:p-5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-[#525866] uppercase">
                Proyeksi 30 Artikel / Bln
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f4f6] text-[#111318]">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 flex min-h-10 flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-2xl font-extrabold leading-none tracking-tight text-[#111318] tabular-nums sm:text-3xl">
                {formatIdr(monthlyEstimateIdr)}
              </span>
              <span className="text-xs font-medium text-[#525866] tabular-nums">
                {formatUsd(monthlyEstimateUsd)}
              </span>
            </div>

            <p className="mt-auto pt-4 text-xs leading-relaxed text-[#525866]">
              Dihitung dari pemakaian nyata per artikel untuk 1 terbitan per
              hari.
            </p>
          </div>

          {/* Kartu 4: Rata-rata Durasi */}
          <div className="snappy-card flex flex-col p-4 sm:p-5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-[#525866] uppercase">
                Rata-Rata Durasi
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f4f6] text-[#111318]">
                <Clock className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-4 flex min-h-10 items-baseline gap-2">
              <span className="text-2xl font-extrabold leading-none tracking-tight text-[#111318] tabular-nums sm:text-3xl">
                {formatDuration(summary.avgDurationMs)}
              </span>
            </div>

            <p className="mt-auto pt-4 text-xs leading-relaxed text-[#525866]">
              Mencakup riset sumber, penulisan, hingga pemeriksaan kualitas.
            </p>
          </div>
        </div>
      </section>

      {/* Filter & Tabel Riwayat Proses */}
      <section aria-label="Tabel riwayat proses">
        {/* Filter Mobile (< sm): 2 dropdown rapi sejajar tanpa scrollbar */}
        <div className="grid grid-cols-2 gap-2.5 border-y border-[#e2e5ec] py-3.5 sm:hidden">
          <div>
            <label
              htmlFor="history-trigger-mobile"
              className="block text-[10px] font-bold tracking-wider text-[#525866] uppercase"
            >
              Pemicu
            </label>
            <select
              id="history-trigger-mobile"
              value={triggerFilter}
              onChange={(e) =>
                setTriggerFilter(e.target.value as TriggerFilter)
              }
              className="mt-1 w-full rounded-none border border-[#d6dae4] bg-white px-2.5 py-2 text-xs font-semibold text-[#111318] focus:border-[#111318] focus:outline-none"
            >
              <option value="all">Semua Pemicu</option>
              <option value="scheduled">Jadwal Otomatis</option>
              <option value="manual">Manual</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="history-status-mobile"
              className="block text-[10px] font-bold tracking-wider text-[#525866] uppercase"
            >
              Status
            </label>
            <select
              id="history-status-mobile"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="mt-1 w-full rounded-none border border-[#d6dae4] bg-white px-2.5 py-2 text-xs font-semibold text-[#111318] focus:border-[#111318] focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="success">Berhasil</option>
              <option value="held">Ditahan</option>
              <option value="failed">Gagal</option>
            </select>
          </div>
        </div>

        {/* Filter Desktop (sm+): pill tab asli 100% utuh */}
        <div className="hidden flex-col gap-3 border-y border-[#e2e5ec] py-3 sm:flex lg:flex-row lg:items-center lg:justify-between">
          {/* Filter Pemicu */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter sumber pemicu"
          >
            {(
              [
                { value: "all", label: "Semua Pemicu" },
                { value: "scheduled", label: "Jadwal Otomatis" },
                { value: "manual", label: "Manual" },
              ] as const
            ).map((tab) => {
              const active = triggerFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTriggerFilter(tab.value)}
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

          {/* Filter Status */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: "all", label: "Semua Status" },
                { value: "success", label: "Berhasil" },
                { value: "held", label: "Ditahan" },
                { value: "failed", label: "Gagal" },
              ] as const
            ).map((st) => {
              const active = statusFilter === st.value;
              return (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => setStatusFilter(st.value)}
                  className={`cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111318] ${
                    active
                      ? "bg-[#facc15] text-[#111318]"
                      : "bg-transparent text-[#525866] hover:text-[#111318]"
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Daftar Riwayat: Khusus HP (< md) berupa daftar ringkas tanpa scroll horizontal; Desktop (md+) tabel terbuka */}
        {filteredRuns.length === 0 ? (
          <div className="border-b border-[#dde1ea] px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#111318]">
              Belum ada catatan proses pada filter ini.
            </p>
            <button
              type="button"
              onClick={() => {
                setTriggerFilter("all");
                setStatusFilter("all");
              }}
              className="btn-ghost mt-3 cursor-pointer text-xs underline underline-offset-4"
            >
              Tampilkan semua riwayat
            </button>
          </div>
        ) : (
          <>
            {/* Tampilan Mobile (< md): daftar ringkas mudah dibaca */}
            <div className="divide-y divide-[#dde1ea] border-b border-[#dde1ea] md:hidden">
              {filteredRuns.map((run) => {
                const statusMeta = getRunStatusMeta(run.status);
                const isScheduled = run.triggerType === "scheduled";
                const displayTitle =
                  run.articleTitle ||
                  run.topicTitle ||
                  "Proses penulisan artikel";

                return (
                  <article key={run.id} className="space-y-3 py-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#525866] tabular-nums">
                        {formatDateTimeWib(run.startedAt)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isScheduled
                              ? "bg-[#facc15] text-[#111318]"
                              : "badge-neutral"
                          }`}
                        >
                          {isScheduled ? "Otomatis" : "Manual"}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="text-sm font-bold leading-snug text-[#111318]">
                        {sanitizeDisplayText(displayTitle)}
                      </p>
                      {run.topicCategory && (
                        <p className="mt-0.5 text-[11px] text-[#525866]">
                          {CATEGORY_META[run.topicCategory].label}
                        </p>
                      )}
                      {run.errorMessage && (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[#991b1b]">
                          {formatFriendlyErrorSummary(
                            run.errorMessage,
                            run.currentStep
                          )}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#eceef2] pt-2.5 text-[11px] text-[#525866] tabular-nums">
                      <span>Tahap {run.currentStep}/6</span>
                      <span>Durasi: {formatDuration(run.durationMs)}</span>
                      <span>
                        Biaya:{" "}
                        <strong className="font-bold text-[#111318]">
                          {formatIdr(run.estimatedCostIdr)}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      {run.articleSlug ? (
                        <Link
                          href={`/articles/${run.articleSlug}`}
                          className="inline-flex items-center gap-1 font-bold text-[#111318] decoration-[#facc15] decoration-2 underline-offset-4 hover:underline"
                        >
                          <span>Buka artikel</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        <span />
                      )}

                      <button
                        type="button"
                        onClick={() => openRunDrawer(run)}
                        className="btn-ghost cursor-pointer text-xs text-[#111318] underline underline-offset-4"
                      >
                        Lihat rincian
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Tampilan Desktop (md+): Tabel Terbuka di Kanvas (100% utuh) */}
            <div className="hidden overflow-x-auto border-b border-[#dde1ea] md:block">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#d6dae4] text-[11px] font-bold tracking-wider text-[#525866] uppercase">
                  <th className="py-3.5 pr-4">Waktu (WIB)</th>
                  <th className="px-4 py-3.5">Pemicu</th>
                  <th className="px-4 py-3.5">Topik &amp; Hasil</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Durasi</th>
                  <th className="px-4 py-3.5 text-right">Biaya</th>
                  <th className="py-3.5 pl-4 text-right">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8ebf2]">
                {filteredRuns.map((run) => {
                  const statusMeta = getRunStatusMeta(run.status);
                  const isScheduled = run.triggerType === "scheduled";
                  const isSelected =
                    isDrawerVisible && displayedRun?.id === run.id;
                  const displayTitle =
                    run.articleTitle ||
                    run.topicTitle ||
                    "Proses penulisan artikel";

                  return (
                    <tr
                      key={run.id}
                      className={`align-top transition-colors ${
                        isSelected ? "bg-[#fefce8]" : "hover:bg-white/70"
                      }`}
                    >
                      <td className="whitespace-nowrap py-4 pr-4 font-medium text-[#111318] tabular-nums">
                        {formatDateTimeWib(run.startedAt)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isScheduled
                              ? "bg-[#facc15] text-[#111318]"
                              : "badge-neutral"
                          }`}
                        >
                          <Calendar className="h-3 w-3" />
                          {isScheduled ? "Jadwal Otomatis" : "Manual"}
                        </span>
                      </td>

                      <td className="max-w-sm px-4 py-4">
                        <p className="font-bold text-[#111318]">
                          {sanitizeDisplayText(displayTitle)}
                        </p>
                        {run.topicCategory && (
                          <p className="mt-0.5 text-[11px] text-[#525866]">
                            {CATEGORY_META[run.topicCategory].label}
                          </p>
                        )}
                        {run.errorMessage && (
                          <p className="mt-1.5 text-[11px] leading-relaxed text-[#991b1b]">
                            {formatFriendlyErrorSummary(
                              run.errorMessage,
                              run.currentStep
                            )}
                          </p>
                        )}
                        {run.articleSlug && (
                          <Link
                            href={`/articles/${run.articleSlug}`}
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#111318] decoration-[#facc15] decoration-2 underline-offset-4 hover:underline"
                          >
                            <span>Buka artikel</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4">
                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                        <p className="mt-1 text-[11px] text-[#6b7280] tabular-nums">
                          Tahap {run.currentStep}/6
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-right font-medium text-[#111318] tabular-nums">
                        {formatDuration(run.durationMs)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">
                        <p className="font-bold text-[#111318]">
                          {formatIdr(run.estimatedCostIdr)}
                        </p>
                        <p className="text-[11px] text-[#6b7280]">
                          {formatUsd(run.estimatedCostUsd)}
                        </p>
                      </td>

                      <td className="whitespace-nowrap py-4 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => openRunDrawer(run)}
                          className="btn-ghost cursor-pointer text-xs text-[#111318] underline underline-offset-4"
                        >
                          Lihat rincian
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>

      {/* Sidebar Preview Kanan (Slide-Over Drawer) dengan transisi masuk/keluar halus */}
      {displayedRun && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Panel pratinjau rincian proses"
          className={`fixed inset-0 z-50 flex justify-end transition-colors duration-300 ease-out ${
            isDrawerVisible ? "bg-black/45" : "pointer-events-none bg-black/0"
          }`}
          onClick={closeRunDrawer}
        >
          <aside
            className={`flex h-full w-full max-w-xl flex-col border-l border-[#111318] bg-white shadow-2xl transition-transform duration-300 ease-out ${
              isDrawerVisible ? "translate-x-0" : "translate-x-full"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header gelap sidebar preview */}
            <div className="flex shrink-0 items-start justify-between gap-4 bg-[#111318] px-4 py-4 text-white sm:px-6 sm:py-5">
              <div>
                <p className="text-[11px] font-bold tracking-widest text-[#facc15] uppercase">
                  Pratinjau Rincian ·{" "}
                  {displayedRun.triggerType === "scheduled"
                    ? "Jadwal Otomatis"
                    : "Manual"}
                </p>
                <h2 className="mt-1.5 text-lg font-extrabold leading-snug text-white">
                  {sanitizeDisplayText(
                    displayedRun.articleTitle ||
                      displayedRun.topicTitle ||
                      "Catatan Proses Penulisan"
                  )}
                </h2>
                <p className="mt-1 text-xs text-white/65 tabular-nums">
                  Mulai: {formatDateTimeWib(displayedRun.startedAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={closeRunDrawer}
                aria-label="Tutup panel rincian"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Ringkasan metrik 4 kolom */}
            <div className="grid shrink-0 grid-cols-2 gap-3.5 border-b border-[#e2e5ec] bg-[#fafbfc] px-4 py-3.5 text-xs sm:grid-cols-4 sm:gap-4 sm:px-6 sm:py-4">
              <div>
                <p className="text-[#525866]">Status</p>
                <p className="mt-1 font-bold text-[#111318]">
                  {getRunStatusMeta(displayedRun.status).label}
                </p>
              </div>
              <div>
                <p className="text-[#525866]">Durasi</p>
                <p className="mt-1 font-bold text-[#111318] tabular-nums">
                  {formatDuration(displayedRun.durationMs)}
                </p>
              </div>
              <div>
                <p className="text-[#525866]">Biaya</p>
                <p className="mt-1 font-bold text-[#111318] tabular-nums">
                  {formatIdr(displayedRun.estimatedCostIdr)}
                </p>
              </div>
              <div>
                <p className="text-[#525866]">Token AI</p>
                <p className="mt-1 font-bold text-[#111318] tabular-nums">
                  {(
                    displayedRun.inputTokens + displayedRun.outputTokens
                  ).toLocaleString("id-ID")}
                </p>
              </div>
            </div>

            {/* Isi scrollable */}
            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-6">
              {/* Kendala 2 lapis: ringkasan editorial + toggle pesan sistem asli */}
              {displayedRun.errorMessage && (
                <div className="border-l-4 border-[#b91c1c] bg-[#fef2f2] p-4 text-xs text-[#7f1d1d]">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c]" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#991b1b]">
                        Ringkasan Kendala
                      </p>
                      <p className="mt-1 leading-relaxed">
                        {formatFriendlyErrorSummary(
                          displayedRun.errorMessage,
                          displayedRun.currentStep
                        )}
                      </p>

                      <button
                        type="button"
                        onClick={() => setShowRawError((prev) => !prev)}
                        className="mt-2.5 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#991b1b] underline underline-offset-4 hover:opacity-80"
                      >
                        <span>
                          {showRawError
                            ? "Sembunyikan pesan sistem asli"
                            : "Lihat pesan sistem asli"}
                        </span>
                        {showRawError ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {showRawError && (
                        <pre className="mt-2.5 overflow-x-auto bg-[#111318] p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words text-[#fecaca]">
                          {sanitizeDisplayText(displayedRun.errorMessage)}
                        </pre>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Daftar catatan tiap tahap 1-6 */}
              <div>
                <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#111318] uppercase">
                  <FileText className="h-3.5 w-3.5" />
                  <span>
                    Catatan Tiap Tahap ({displayedRun.stepLogs.length}/6)
                  </span>
                </p>

                {displayedRun.stepLogs.length === 0 ? (
                  <p className="mt-3 text-xs text-[#525866]">
                    Belum ada catatan tahap yang tersimpan pada proses ini.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-[#e8ebf2] border-y border-[#e8ebf2]">
                    {displayedRun.stepLogs.map((log, idx) => {
                      const isOk = log.status === "success";
                      const isHeld =
                        log.status === "held" || log.status === "skipped";
                      return (
                        <div
                          key={`${log.step}-${idx}`}
                          className="flex items-start justify-between gap-4 py-3.5 text-xs"
                        >
                          <div className="flex items-start gap-2.5">
                            {isOk ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" />
                            ) : isHeld ? (
                              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c]" />
                            ) : (
                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c]" />
                            )}
                            <div>
                              <p className="font-bold text-[#111318]">
                                Tahap {log.step}: {sanitizeDisplayText(log.name)}
                              </p>
                              <p className="mt-1 leading-relaxed text-[#525866]">
                                {sanitizeDisplayText(log.message)}
                              </p>
                            </div>
                          </div>

                          <span className="shrink-0 font-medium text-[#525866] tabular-nums">
                            {formatDuration(log.durationMs)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer aksi tetap di bawah drawer */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#e2e5ec] bg-[#fafbfc] px-4 py-3.5 sm:px-6 sm:py-4">
             

              {displayedRun.articleSlug && (
                <Link
                  href={`/articles/${displayedRun.articleSlug}`}
                  className="btn-pill-yellow px-5 py-2 text-xs"
                >
                  <span>Buka Artikel</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
