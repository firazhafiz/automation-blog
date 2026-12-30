import { config as loadEnv } from "dotenv";
import { formatIdr, formatUsd } from "../src/lib/config/pricing";
import {
  hasSuccessfulScheduledRunToday,
  recoverStaleRunningRuns,
} from "../src/lib/db/runs";
import { runFullPipeline } from "../src/lib/pipeline/orchestrator";
import { syncSatuPersenSitemap } from "../src/lib/pipeline/sitemap-sync";

// Muat .env.local jika dijalankan lokal; di GitHub Actions variabel sudah tersedia di process.env
loadEnv({ path: ".env.local" });
loadEnv();

async function main() {
  const isScheduled =
    process.argv.includes("--scheduled") ||
    process.env.GITHUB_EVENT_NAME === "schedule";
  const triggerType = isScheduled ? "scheduled" : "manual";

  console.log("==============================================================");
  console.log(`[run-daily] Satu Persen Blog Automation (trigger=${triggerType})`);
  console.log(`[run-daily] Waktu mulai: ${new Date().toISOString()}`);
  console.log("==============================================================");

  // Pulihkan run yang mungkin macet/timeout sebelumnya agar antrean kembali bersih
  const recovered = await recoverStaleRunningRuns(5);
  if (recovered.recoveredCount > 0) {
    console.log(
      `[run-daily] Stale-run recovery: ${recovered.recoveredCount} run macet ditandai failed & topiknya dikembalikan ke antrean.`
    );
  }

  // Daily Idempotency Guard: pastikan maksimal 1 artikel scheduled sukses per tanggal WIB
  // sehingga jendela cron cadangan tidak pernah membuat artikel ganda di hari yang sama.
  if (triggerType === "scheduled" && !process.argv.includes("--force")) {
    const check = await hasSuccessfulScheduledRunToday();
    if (check.exists) {
      console.log(
        `[run-daily] Idempotency guard: sudah ada 1 artikel terjadwal sukses pada ${check.dateWib} WIB (runId=${check.runId}). Slot cadangan dilewati bersih (0 token terpakai).`
      );
      return;
    }
  }

  // Refresh ringan cache sitemap (otomatis dilewati jika < 20 jam lalu)
  try {
    const syncRes = await syncSatuPersenSitemap({ minIntervalHours: 20 });
    if (syncRes.skipped) {
      console.log(`[run-daily] Sitemap cache: ${syncRes.reason}`);
    } else {
      console.log(
        `[run-daily] Sitemap cache diperbarui: ${syncRes.cachedTotal} artikel /blog (${(syncRes.durationMs / 1000).toFixed(1)}s)`
      );
    }
  } catch (syncErr) {
    // Jangan gagalkan automasi harian hanya karena refresh sitemap sementara gagal;
    // cache existing_blog_posts yang sudah ada di DB tetap dipakai oleh Step 2.
    console.warn(
      "[run-daily] Peringatan refresh sitemap (tetap lanjut pakai cache DB):",
      syncErr instanceof Error ? syncErr.message : syncErr
    );
  }

  const result = await runFullPipeline({
    triggerType,
    onStepComplete: (stepRes) => {
      const dur = stepRes.result?.durationMs
        ? `${(stepRes.result.durationMs / 1000).toFixed(1)}s`
        : "-";
      console.log(
        `[Langkah ${stepRes.step}/6] [${stepRes.status.toUpperCase()}] (${dur}) ${stepRes.message}`
      );
    },
  });

  console.log("==============================================================");
  console.log(`[run-daily] Status akhir : ${result.status}`);
  console.log(`[run-daily] Run ID       : ${result.run.id}`);
  console.log(`[run-daily] Article Slug : ${result.articleSlug ?? "-"}`);
  console.log(
    `[run-daily] Durasi total : ${(result.run.duration_ms / 1000).toFixed(1)}s`
  );
  console.log(
    `[run-daily] Token usage  : input=${result.run.input_tokens}, output=${result.run.output_tokens}`
  );
  console.log(
    `[run-daily] Est. biaya   : ${formatIdr(result.run.estimated_cost_idr)} (${formatUsd(Number(result.run.estimated_cost_usd))})`
  );
  if (result.error) {
    console.error(`[run-daily] Error        : ${result.error}`);
  }
  console.log("==============================================================");

  if (result.status === "failed") {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(
    "[run-daily] Fatal error:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
