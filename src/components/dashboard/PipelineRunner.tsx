"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";
import { formatIdr } from "@/lib/config/pricing";
import type { DemoQuotaStatus } from "@/lib/auth/demo-guard";

interface PipelineRunnerProps {
  nextTopicTitle: string | null;
  queuedCount: number;
  initialQuota: DemoQuotaStatus;
}

type StepUiStatus =
  | "idle"
  | "running"
  | "success"
  | "held"
  | "skipped"
  | "failed";

interface StepProgressItem {
  step: 1 | 2 | 3 | 4 | 5 | 6;
  shortLabel: string;
  label: string;
  status: StepUiStatus;
  message: string;
  durationMs?: number;
}

const INITIAL_STEPS: StepProgressItem[] = [
  {
    step: 1,
    shortLabel: "Topik",
    label: "Memilih topik & pemeriksaan keamanan",
    status: "idle",
    message: "",
  },
  {
    step: 2,
    shortLabel: "Duplikasi",
    label: "Memeriksa kesamaan topik di blog Satu Persen",
    status: "idle",
    message: "",
  },
  {
    step: 3,
    shortLabel: "Riset",
    label: "Mencari sumber rujukan & foto sampul unik",
    status: "idle",
    message: "",
  },
  {
    step: 4,
    shortLabel: "Penulisan",
    label: "Menulis artikel lengkap terstruktur",
    status: "idle",
    message: "",
  },
  {
    step: 5,
    shortLabel: "Kualitas",
    label: "Menilai kualitas & perbaikan otomatis",
    status: "idle",
    message: "",
  },
  {
    step: 6,
    shortLabel: "Simpan",
    label: "Menyimpan artikel & menghitung biaya",
    status: "idle",
    message: "",
  },
];

interface StepApiResponse {
  ok: boolean;
  runId?: string;
  step?: number;
  status?: StepUiStatus;
  message?: string;
  shouldStop?: boolean;
  nextStep?: number | null;
  error?: string | null;
  quota?: DemoQuotaStatus;
  runSummary?: {
    status: string;
    durationMs: number;
    estimatedCostIdr: number;
    topicTitle: string | null;
    articleSlug: string | null;
    stepLogs: { step: number; durationMs: number }[];
  };
}

export function PipelineRunner({
  nextTopicTitle,
  queuedCount,
  initialQuota,
}: PipelineRunnerProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [quota, setQuota] = useState<DemoQuotaStatus>(initialQuota);
  const [steps, setSteps] = useState<StepProgressItem[]>(INITIAL_STEPS);
  const [isRunning, setIsRunning] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [finalOutcome, setFinalOutcome] = useState<{
    status: "success" | "held" | "failed";
    message: string;
    articleSlug: string | null;
    topicTitle: string | null;
    durationMs: number;
    costIdr: number;
  } | null>(null);

  const resetProgress = () => {
    setSteps(INITIAL_STEPS);
    setErrorBanner(null);
    setFinalOutcome(null);
  };

  const updateStep = (
    stepNum: number,
    patch: Partial<Omit<StepProgressItem, "step" | "label" | "shortLabel">>
  ) => {
    setSteps((prev) =>
      prev.map((item) => (item.step === stepNum ? { ...item, ...patch } : item))
    );
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRunning) return;

    if (!password.trim()) {
      setErrorBanner("Masukkan password akses demo terlebih dahulu.");
      return;
    }

    setIsRunning(true);
    setErrorBanner(null);
    setFinalOutcome(null);
    setSteps(INITIAL_STEPS);

    let currentRunId: string | undefined;

    try {
      for (let stepNum = 1; stepNum <= 6; stepNum++) {
        updateStep(stepNum, {
          status: "running",
          message: "Sedang diproses...",
        });

        const res = await fetch("/api/pipeline/step", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            step: stepNum,
            runId: currentRunId,
            password: password.trim(),
          }),
        });

        const data = (await res.json()) as StepApiResponse;

        if (data.quota) {
          setQuota(data.quota);
        }

        if (!res.ok || !data.ok) {
          const errMsg =
            data.error ||
            data.message ||
            "Terjadi kendala saat menjalankan tahap ini.";
          updateStep(stepNum, {
            status: "failed",
            message: errMsg,
          });
          setErrorBanner(errMsg);
          if (data.runSummary) {
            setFinalOutcome({
              status: "failed",
              message: errMsg,
              articleSlug: null,
              topicTitle: data.runSummary.topicTitle,
              durationMs: data.runSummary.durationMs,
              costIdr: data.runSummary.estimatedCostIdr,
            });
          }
          break;
        }

        currentRunId = data.runId ?? currentRunId;
        const stepLog = data.runSummary?.stepLogs?.find(
          (l) => l.step === stepNum
        );
        const stepStatus: StepUiStatus = data.status ?? "success";

        updateStep(stepNum, {
          status: stepStatus,
          message: data.message ?? "Selesai",
          durationMs: stepLog?.durationMs,
        });

        if (data.shouldStop || !data.nextStep) {
          const summaryStatus =
            data.runSummary?.status === "success"
              ? "success"
              : data.runSummary?.status === "held"
                ? "held"
                : "failed";

          setFinalOutcome({
            status: summaryStatus,
            message: data.message ?? "Proses selesai.",
            articleSlug: data.runSummary?.articleSlug ?? null,
            topicTitle: data.runSummary?.topicTitle ?? null,
            durationMs: data.runSummary?.durationMs ?? 0,
            costIdr: data.runSummary?.estimatedCostIdr ?? 0,
          });

          router.refresh();
          break;
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Koneksi terputus saat menjalankan proses.";
      setErrorBanner(msg);
    } finally {
      setIsRunning(false);
    }
  };

  const hasStarted = steps.some((s) => s.status !== "idle");
  const activeStep = steps.find((s) => s.status === "running");
  const completedSteps = steps.filter(
    (s) => s.status !== "idle" && s.status !== "running"
  );
  const doneCount = steps.filter((s) => s.status === "success").length;
  const progressPercent = finalOutcome
    ? finalOutcome.status === "success"
      ? 100
      : Math.max(16, Math.round((completedSteps.length / 6) * 100))
    : Math.min(
        95,
        Math.round(((doneCount + (activeStep ? 0.5 : 0)) / 6) * 100)
      );

  return (
    <section
      id="jalankan-sekarang"
      className="snappy-dark-banner scroll-mt-24 p-5 text-white sm:p-8"
      aria-label="Jalankan Sekarang"
    >
      {/* Header banner gelap */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold tracking-widest text-[#facc15] uppercase">
            Simulasi Langsung
          </p>
          <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            Jalankan Pembuatan Artikel Sekarang
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-white/70 sm:text-sm">
            Sistem otomatis mengambil topik prioritas berikutnya dari antrean
            harian, lalu menampilkan progres setiap tahap secara langsung di
            layar.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span
            className={`rounded-full px-3.5 py-1 text-xs font-semibold tabular-nums ${
              quota.remaining > 0
                ? "bg-white/10 text-white"
                : "bg-[#991b1b] text-white"
            }`}
          >
            Sisa kuota hari ini: {quota.remaining}/{quota.limit}
          </span>
          {hasStarted && !isRunning && (
            <button
              type="button"
              onClick={resetProgress}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 transition-colors hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Form ringkas: cukup password + klik Jalankan Sekarang */}
      <form onSubmit={handleRun} className="mt-6">
        <div className="grid gap-3 sm:grid-cols-12 sm:items-center">
          <div className="relative sm:col-span-8 lg:col-span-9">
            <label htmlFor="demo-password" className="sr-only">
              Password Akses Demo
            </label>
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/50" />
            <input
              id="demo-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isRunning}
              placeholder="Masukkan password akses demo untuk mulai"
              autoComplete="current-password"
              className="w-full rounded-none border border-white/20 bg-white/5 py-3 pr-10 pl-10 text-sm text-white placeholder:text-white/45 focus:border-[#facc15] focus:bg-white/10 focus:outline-none disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? "Sembunyikan password" : "Tampilkan password"
              }
              className="absolute top-1/2 right-3 -translate-y-1/2 text-white/55 hover:text-white"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="sm:col-span-4 lg:col-span-3">
            <button
              type="submit"
              disabled={isRunning || quota.remaining <= 0}
              className="btn-pill-yellow w-full px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>Jalankan Sekarang</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Info topik otomatis berikutnya dari antrean */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-white/65">
          <span>
            {nextTopicTitle ? (
              <>
                Topik berikutnya dari antrean:{" "}
                <strong className="font-semibold text-white/90">
                  {nextTopicTitle}
                </strong>
              </>
            ) : (
              "Antrean kosong: sistem akan membuat ide topik baru secara otomatis."
            )}
          </span>
          <Link
            href="/queue"
            className="inline-flex items-center gap-1 font-semibold text-[#facc15] transition-opacity hover:opacity-80"
          >
            <span>Lihat antrean ({queuedCount})</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </form>

      {/* Pesan error form / auth */}
      {errorBanner && !hasStarted && (
        <div className="mt-4 flex items-start gap-2.5 border-l-4 border-[#f87171] bg-[#7f1d1d]/35 px-4 py-3 text-xs text-[#fecaca]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{errorBanner}</p>
        </div>
      )}

      {/* Saat belum berjalan: ringkasan alur 1 baris */}
      {!hasStarted && (
        <p className="mt-5 border-t border-white/10 pt-4 text-xs text-white/55">
          Proses berjalan dalam 6 tahap terpantau: pilih topik, cek duplikasi,
          riset rujukan & foto sampul unik, penulisan artikel, pemeriksaan
          kualitas, dan penyimpanan hasil.
        </p>
      )}

      {/* Panel progres interaktif: hanya muncul saat proses dimulai */}
      {hasStarted && (
        <div className="mt-6 border border-white/15 bg-[#181b23] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              {isRunning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#facc15]" />
                  <span>
                    Tahap {activeStep?.step ?? doneCount + 1} dari 6 sedang
                    berjalan
                  </span>
                </>
              ) : finalOutcome?.status === "success" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#4ade80]" />
                  <span>Seluruh tahap selesai</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3.5 w-3.5 text-[#f87171]" />
                  <span>Proses dihentikan pada tahap {completedSteps.length}</span>
                </>
              )}
            </div>

            <span className="text-xs font-bold text-[#facc15] tabular-nums">
              {progressPercent}%
            </span>
          </div>

          <div className="mt-2.5 h-1.5 w-full overflow-hidden bg-white/10">
            <div
              className={`h-full transition-all duration-500 ${
                finalOutcome?.status === "failed" ||
                finalOutcome?.status === "held"
                  ? "bg-[#f87171]"
                  : finalOutcome?.status === "success"
                    ? "bg-[#4ade80]"
                    : "bg-[#facc15]"
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="mt-5 grid grid-cols-6 gap-1.5 sm:gap-2">
            {steps.map((item) => {
              const isStepRunning = item.status === "running";
              const isDone = item.status === "success";
              const isStopped =
                item.status === "held" ||
                item.status === "skipped" ||
                item.status === "failed";

              return (
                <div
                  key={item.step}
                  className="flex flex-col items-center text-center"
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${
                      isDone
                        ? "bg-[#22c55e] text-[#111318]"
                        : isStepRunning
                          ? "bg-[#facc15] text-[#111318] ring-4 ring-[#facc15]/25"
                          : isStopped
                            ? "bg-[#ef4444] text-white"
                            : "border border-white/20 bg-white/5 text-white/45"
                    }`}
                  >
                    {isDone ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : isStepRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isStopped ? (
                      <X className="h-3.5 w-3.5" />
                    ) : (
                      item.step
                    )}
                  </span>
                  <span
                    className={`mt-1.5 hidden text-[11px] font-medium sm:block ${
                      isStepRunning
                        ? "font-bold text-[#facc15]"
                        : isDone
                          ? "text-white/85"
                          : isStopped
                            ? "text-[#fca5a5]"
                            : "text-white/40"
                    }`}
                  >
                    {item.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>

          {activeStep && (
            <div className="mt-5 flex items-start gap-3 border-l-4 border-[#facc15] bg-white/5 px-4 py-3">
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#facc15]" />
              <div>
                <p className="text-sm font-bold text-white">
                  {activeStep.step}. {activeStep.label}
                </p>
                <p className="mt-0.5 text-xs text-white/70">
                  Mohon tunggu sebentar, sistem sedang memproses tahap ini...
                </p>
              </div>
            </div>
          )}

          {completedSteps.length > 0 && (
            <div className="mt-4 divide-y divide-white/10 border-t border-white/10">
              {completedSteps.map((item) => {
                const isDone = item.status === "success";
                return (
                  <div
                    key={item.step}
                    className="flex flex-col justify-between gap-1.5 py-2.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                          isDone
                            ? "bg-[#22c55e]/20 text-[#4ade80]"
                            : "bg-[#ef4444]/20 text-[#fca5a5]"
                        }`}
                      >
                        {isDone ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <ShieldAlert className="h-3 w-3" />
                        )}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {item.step}. {item.label}
                        </p>
                        <p
                          className={`mt-0.5 text-xs leading-relaxed ${
                            isDone ? "text-white/65" : "text-[#fca5a5]"
                          }`}
                        >
                          {item.message}
                        </p>
                      </div>
                    </div>

                    {typeof item.durationMs === "number" && (
                      <span className="pl-6 text-[11px] font-medium text-white/50 tabular-nums sm:shrink-0 sm:pl-0">
                        {(item.durationMs / 1000).toFixed(1)} dtk
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {finalOutcome && (
            <div
              className={`mt-5 flex flex-col justify-between gap-4 border-l-4 px-4 py-4 sm:flex-row sm:items-center ${
                finalOutcome.status === "success"
                  ? "border-[#4ade80] bg-[#14532d]/35"
                  : "border-[#f87171] bg-[#7f1d1d]/35"
              }`}
            >
              <div>
                <p
                  className={`text-sm font-bold ${
                    finalOutcome.status === "success"
                      ? "text-[#86efac]"
                      : "text-[#fecaca]"
                  }`}
                >
                  {finalOutcome.status === "success"
                    ? "Artikel baru berhasil dibuat dan siap ditinjau"
                    : finalOutcome.status === "held"
                      ? "Proses dihentikan untuk tinjauan manusia"
                      : "Proses berhenti karena kendala"}
                </p>
                <p className="mt-1 text-xs text-white/75">
                  {finalOutcome.topicTitle ? `${finalOutcome.topicTitle} · ` : ""}
                  Durasi {(finalOutcome.durationMs / 1000).toFixed(1)} detik ·
                  Perkiraan biaya {formatIdr(finalOutcome.costIdr)}
                </p>
              </div>

              {finalOutcome.articleSlug && (
                <Link
                  href={`/articles/${finalOutcome.articleSlug}`}
                  className="btn-pill-yellow shrink-0 px-5 py-2.5 text-xs"
                >
                  <span>Buka Artikel</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
