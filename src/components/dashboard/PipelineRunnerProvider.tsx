"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { DemoQuotaStatus } from "@/lib/auth/demo-guard";

export type StepUiStatus =
  | "idle"
  | "running"
  | "success"
  | "held"
  | "skipped"
  | "failed";

export interface StepProgressItem {
  step: 1 | 2 | 3 | 4 | 5 | 6;
  shortLabel: string;
  label: string;
  status: StepUiStatus;
  message: string;
  durationMs?: number;
}

export interface FinalRunOutcome {
  status: "success" | "held" | "failed";
  message: string;
  articleSlug: string | null;
  topicTitle: string | null;
  durationMs: number;
  costIdr: number;
}

export const INITIAL_STEPS: StepProgressItem[] = [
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

interface PipelineRunnerContextValue {
  steps: StepProgressItem[];
  isRunning: boolean;
  errorBanner: string | null;
  finalOutcome: FinalRunOutcome | null;
  quota: DemoQuotaStatus | null;
  syncInitialQuota: (initialQuota: DemoQuotaStatus) => void;
  startRun: (rawPassword: string) => Promise<void>;
  resetProgress: () => void;
}

const PipelineRunnerContext = createContext<PipelineRunnerContextValue | null>(
  null
);

export function PipelineRunnerProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [steps, setSteps] = useState<StepProgressItem[]>(INITIAL_STEPS);
  const [isRunning, setIsRunning] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [finalOutcome, setFinalOutcome] = useState<FinalRunOutcome | null>(
    null
  );
  const [quota, setQuota] = useState<DemoQuotaStatus | null>(null);

  const isRunningRef = useRef(false);
  const hasAuthoritativeQuotaRef = useRef(false);
  const activeRunIdRef = useRef<string | null>(null);
  const activePasswordRef = useRef<string | null>(null);

  // Lindungi proses berjalan dari reload tidak sengaja (F5 / tutup tab / pindah URL di tab sama)
  // dan kirim sinyal pembatalan ke server via sendBeacon jika pengguna tetap menutup halaman.
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isRunningRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const handlePageHide = () => {
      if (!isRunningRef.current) return;
      const runId = activeRunIdRef.current;
      const password = activePasswordRef.current;
      if (!runId || !password) return;

      const payload = JSON.stringify({ runId, password });
      if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/pipeline/cancel", blob);
      } else {
        void fetch("/api/pipeline/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        });
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, []);

  const syncInitialQuota = useCallback((initialQuota: DemoQuotaStatus) => {
    setQuota((prev) => {
      if (!prev) return initialQuota;
      if (!hasAuthoritativeQuotaRef.current) return initialQuota;
      if (initialQuota.dateWib !== prev.dateWib) {
        hasAuthoritativeQuotaRef.current = false;
        return initialQuota;
      }
      if (initialQuota.used > prev.used) {
        return initialQuota;
      }
      return prev;
    });
  }, []);

  const resetProgress = useCallback(() => {
    if (isRunningRef.current) return;
    setSteps(INITIAL_STEPS);
    setErrorBanner(null);
    setFinalOutcome(null);
  }, []);

  const updateStep = useCallback(
    (
      stepNum: number,
      patch: Partial<Omit<StepProgressItem, "step" | "label" | "shortLabel">>
    ) => {
      setSteps((prev) =>
        prev.map((item) =>
          item.step === stepNum ? { ...item, ...patch } : item
        )
      );
    },
    []
  );

  const startRun = useCallback(
    async (rawPassword: string) => {
      if (isRunningRef.current) return;

      const trimmedPassword = rawPassword.trim();
      if (!trimmedPassword) {
        setErrorBanner("Masukkan password akses demo terlebih dahulu.");
        return;
      }

      isRunningRef.current = true;
      activeRunIdRef.current = null;
      activePasswordRef.current = trimmedPassword;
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
              password: trimmedPassword,
            }),
          });

          const data = (await res.json()) as StepApiResponse;

          if (data.runId) {
            currentRunId = data.runId;
            activeRunIdRef.current = data.runId;
          }

          if (!res.ok || !data.ok) {
            if (data.quota) {
              hasAuthoritativeQuotaRef.current = true;
              setQuota(data.quota);
            }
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
            router.refresh();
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
            // Perbarui sisa kuota tepat saat seluruh proses selesai & artikel tersimpan
            if (data.quota) {
              hasAuthoritativeQuotaRef.current = true;
              setQuota(data.quota);
            }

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
        isRunningRef.current = false;
        activeRunIdRef.current = null;
        activePasswordRef.current = null;
        setIsRunning(false);
      }
    },
    [router, updateStep]
  );

  return (
    <PipelineRunnerContext.Provider
      value={{
        steps,
        isRunning,
        errorBanner,
        finalOutcome,
        quota,
        syncInitialQuota,
        startRun,
        resetProgress,
      }}
    >
      {children}
    </PipelineRunnerContext.Provider>
  );
}

export function usePipelineRunner(): PipelineRunnerContextValue {
  const ctx = useContext(PipelineRunnerContext);
  if (!ctx) {
    throw new Error(
      "usePipelineRunner harus digunakan di dalam PipelineRunnerProvider."
    );
  }
  return ctx;
}
