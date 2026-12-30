import { config as loadEnv } from "dotenv";
import { formatIdr, formatUsd } from "../src/lib/config/pricing";
import { getArticleBySlug } from "../src/lib/db/articles";
import { listTopics } from "../src/lib/db/topics";
import { runFullPipeline } from "../src/lib/pipeline/orchestrator";

loadEnv({ path: ".env.local" });
loadEnv();

async function main() {
  const safetyTestMode = process.argv.includes("--safety-test");
  const topicIdArg = process.argv
    .find((arg) => arg.startsWith("--topic-id="))
    ?.split("=")[1];

  const topics = await listTopics();
  let chosenTopicId = topicIdArg;

  if (!chosenTopicId) {
    if (safetyTestMode) {
      const highRiskTopic = topics.find(
        (t) => t.risk_level === "high_risk" && t.status === "queued"
      );
      if (!highRiskTopic) {
        throw new Error(
          "Tidak ada topik high_risk berstatus queued untuk --safety-test."
        );
      }
      chosenTopicId = highRiskTopic.id;
      console.log(
        `[test-pipeline] Mode Safety Test — memilih topik high-risk: "${highRiskTopic.title}"`
      );
    } else {
      // Pilih topik cadangan (priority 4..89) agar Prioritas 1-3 tetap utuh
      // untuk jadwal otomatis harian (30 Des, 31 Des, 1 Jan).
      const backupTopic = topics.find(
        (t) => t.status === "queued" && t.priority >= 4 && t.priority < 90
      );
      if (!backupTopic) {
        throw new Error(
          "Tidak ada topik cadangan (priority 4..89) berstatus queued. Berikan --topic-id=<uuid> jika ingin memilih topik spesifik."
        );
      }
      chosenTopicId = backupTopic.id;
      console.log(
        `[test-pipeline] Memilih topik cadangan (prioritas ${backupTopic.priority}): "${backupTopic.title}"`
      );
    }
  }

  const result = await runFullPipeline({
    triggerType: "manual",
    preferredTopicId: chosenTopicId,
    onStepComplete: (stepRes) => {
      const dur = stepRes.result?.durationMs
        ? `${(stepRes.result.durationMs / 1000).toFixed(1)}s`
        : "-";
      console.log(
        `[Langkah ${stepRes.step}/6] [${stepRes.status.toUpperCase()}] (${dur}) ${stepRes.message}`
      );
    },
  });

  console.log("\n=== RINGKASAN TEST PIPELINE ===");
  console.log("Run ID      :", result.run.id);
  console.log("Status      :", result.status);
  console.log("Durasi      :", `${(result.run.duration_ms / 1000).toFixed(1)}s`);
  console.log(
    "Biaya       :",
    `${formatIdr(result.run.estimated_cost_idr)} (${formatUsd(Number(result.run.estimated_cost_usd))})`
  );

  if (result.articleSlug) {
    const saved = await getArticleBySlug(result.articleSlug);
    if (saved) {
      console.log("Slug        :", saved.slug);
      console.log("Title       :", saved.title);
      console.log("Status Art. :", saved.status);
      console.log("Skor        :", {
        SEO: saved.seo_score,
        AEO: saved.aeo_score,
        GEO: saved.geo_score,
      });
      console.log("Kata / Refs :", `${saved.word_count} kata | ${saved.references_list.length} sumber HTTP 200`);
      console.log("Reviewer    :", saved.reviewer_name);
      console.log("Crisis Disc.:", saved.has_crisis_disclaimer);
    }
  }

  if (result.status === "failed") {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(
    "[test-pipeline] Gagal:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
