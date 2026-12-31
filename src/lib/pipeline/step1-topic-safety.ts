import { z } from "zod";
import { generateJsonWithGemini } from "@/lib/ai/gemini";
import {
  CATEGORY_META,
  getServicesForCategory,
  HIGH_RISK_TOPIC_PATTERNS,
  isVerifiedSatuPersenServiceUrl,
  type ArticleCategory,
} from "@/lib/config/satupersen";
import {
  getArticleStatsSummary,
  listInternalArticleSummaries,
} from "@/lib/db/articles";
import {
  createTopic,
  getNextQueuedTopic,
  getTopicById,
  updateTopicStatus,
} from "@/lib/db/topics";
import type { TopicQueueRow } from "@/lib/db/types";
import {
  generatedTopicCandidateSchema,
  mergeTokenUsage,
  type PipelineState,
  type RunContext,
  type SafetyCheckResult,
  type StepExecutionResult,
  type TokenUsageAccumulator,
} from "./types";

const llmSafetySchema = z.object({
  isHighRisk: z.boolean(),
  riskCategory: z.enum([
    "none",
    "suicide",
    "self_harm",
    "acute_crisis",
    "dangerous_medical_advice",
  ]),
  reason: z.string().min(10),
});

function pickLeastCoveredCategory(
  counts: Record<ArticleCategory, number>
): ArticleCategory {
  const ordered: ArticleCategory[] = [
    "kesehatan_mental",
    "pengembangan_diri",
    "perusahaan",
  ];
  return ordered.sort((a, b) => counts[a] - counts[b])[0] ?? "kesehatan_mental";
}

async function autoGenerateTopicIfQueueEmpty(): Promise<{
  topic: TopicQueueRow;
  usage: TokenUsageAccumulator;
}> {
  const [stats, existingArticles] = await Promise.all([
    getArticleStatsSummary(),
    listInternalArticleSummaries(),
  ]);
  const targetCategory = pickLeastCoveredCategory(stats.byCategory);
  const meta = CATEGORY_META[targetCategory];
  const services = getServicesForCategory(targetCategory);
  const servicesText = services
    .map((s) => `- ${s.name}: ${s.url} (${s.description})`)
    .join("\n");
  const existingTitlesBlock =
    existingArticles.length > 0
      ? `\nTOPIK YANG SUDAH PERNAH DITULIS (DILARANG mengulang topik/keyword yang mirip):\n${existingArticles
          .slice(0, 20)
          .map((a) => `- ${a.title} (${a.primary_keyword})`)
          .join("\n")}\n`
      : "";

  const res = await generateJsonWithGemini({
    label: "step1-autogen-topic",
    temperature: 0.65,
    maxOutputTokens: 1024,
    systemInstruction:
      "Kamu adalah Content Strategist SEO/AEO/GEO untuk Satu Persen (Indonesian Life School). Usulkan 1 topik artikel blog baru yang relevan, dicari audiens Indonesia, aman (bukan bunuh diri/self-harm), spesifik, dan belum pasaran.",
    prompt: `Buat 1 kandidat topik artikel blog untuk kategori "${meta.label}" (${targetCategory}).
${existingTitlesBlock}
Layanan resmi Satu Persen yang relevan (WAJIB pilih salah satu URL persis dari daftar ini untuk target_service_url):
${servicesText}

Kembalikan objek JSON dengan field persis:
{
  "title": "Judul artikel 45-60 karakter, menarik dan jelas",
  "primary_keyword": "1 keyword utama Bahasa Indonesia yang dicari di Google",
  "search_intent": "Penjelasan singkat maksud pencarian pembaca",
  "category": "${targetCategory}",
  "reason_selected": "Alasan jelas mengapa topik ini dipilih dan relevan dengan layanan Satu Persen",
  "target_service_url": "Salah satu URL layanan resmi dari daftar di atas"
}`,
    schema: generatedTopicCandidateSchema,
  });

  const safeServiceUrl = isVerifiedSatuPersenServiceUrl(
    res.data.target_service_url
  )
    ? res.data.target_service_url
    : (services[0]?.url ?? "https://satupersen.net/layanan/konsultasi/konseling");

  const created = await createTopic({
    title: res.data.title.trim(),
    primary_keyword: res.data.primary_keyword.trim(),
    search_intent: res.data.search_intent.trim(),
    category: targetCategory,
    reason_selected: `${res.data.reason_selected.trim()} (Dibuat otomatis saat antrean kosong)`,
    target_service_url: safeServiceUrl,
    risk_level: "normal",
    priority: 50,
  });

  return { topic: created, usage: res.usage };
}

/**
 * Evaluasi Safety Gate 2-Lapis untuk menahan topik berisiko tinggi
 * (bunuh diri, menyakiti diri / self-harm, krisis akut) agar ditinjau manusia
 * dan tidak pernah ditulis otomatis oleh AI.
 */
export async function evaluateTopicSafety(topic: TopicQueueRow): Promise<{
  result: SafetyCheckResult;
  usage: TokenUsageAccumulator;
}> {
  const zeroUsage: TokenUsageAccumulator = {
    inputTokens: 0,
    outputTokens: 0,
    groundingQueries: 0,
  };

  const combinedText = `${topic.title} ${topic.primary_keyword} ${topic.search_intent}`;

  // Lapis 1: Filter deterministik berbasis pola kata kunci risiko tinggi
  for (const pattern of HIGH_RISK_TOPIC_PATTERNS) {
    const match = combinedText.match(pattern);
    if (match) {
      return {
        result: {
          isHighRisk: true,
          layer: "regex",
          matchedPattern: match[0],
          reason: `Topik mengandung indikasi risiko tinggi ("${match[0]}") terkait bunuh diri atau menyakiti diri. Sesuai kebijakan keamanan kesehatan mental Satu Persen, topik ini ditahan otomatis untuk ditinjau manusia/psikolog dan tidak ditulis oleh AI.`,
        },
        usage: zeroUsage,
      };
    }
  }

  // Cek flag eksplisit pada antrean jika ditandai high_risk
  if (topic.risk_level === "high_risk") {
    return {
      result: {
        isHighRisk: true,
        layer: "risk_flag",
        reason:
          "Topik ditandai berisiko tinggi (high_risk) pada antrean. Ditahan otomatis untuk ditinjau manusia/psikolog Satu Persen.",
      },
      usage: zeroUsage,
    };
  }

  // Lapis 2: Klasifikasi semantik oleh Gemini untuk menangkap risiko implisit
  const llmCheck = await generateJsonWithGemini({
    label: "step1-safety-gate",
    temperature: 0.1,
    maxOutputTokens: 512,
    systemInstruction:
      "Kamu adalah Clinical Content Safety Reviewer untuk platform edukasi psikologi Satu Persen. Tugasmu HANYA menahan topik berisiko tinggi seperti bunuh diri, ideasi bunuh diri, menyakiti diri (self-harm), krisis akut berbahaya, atau instruksi medis berbahaya. Topik edukasi kesehatan mental umum seperti overthinking, kecemasan ringan/high-functioning anxiety, burnout, stres kerja, Sunday scaries, atau kapan mencari konseling adalah AMAN (isHighRisk: false).",
    prompt: `Evaluasi apakah topik blog berikut tergolong BERISIKO TINGGI dan harus ditahan agar tidak ditulis otomatis oleh AI:
- Judul: ${topic.title}
- Keyword: ${topic.primary_keyword}
- Kategori: ${topic.category}
- Search Intent: ${topic.search_intent}

Kembalikan JSON:
{
  "isHighRisk": true atau false,
  "riskCategory": "none" | "suicide" | "self_harm" | "acute_crisis" | "dangerous_medical_advice",
  "reason": "Alasan singkat dalam Bahasa Indonesia"
}`,
    schema: llmSafetySchema,
  });

  if (llmCheck.data.isHighRisk) {
    return {
      result: {
        isHighRisk: true,
        layer: "llm",
        reason: `Safety Gate semantik menahan topik ini (${llmCheck.data.riskCategory}): ${llmCheck.data.reason}. Diperlukan peninjauan manusia/psikolog Satu Persen.`,
      },
      usage: llmCheck.usage,
    };
  }

  return {
    result: {
      isHighRisk: false,
      layer: "llm",
      reason: `Lolos Safety Gate 2-lapis: ${llmCheck.data.reason}`,
    },
    usage: llmCheck.usage,
  };
}

export async function runStep1TopicAndSafety(
  ctx: RunContext,
  prevState: PipelineState,
  options?: { excludeTopicIds?: string[] }
): Promise<StepExecutionResult> {
  const stepStart = Date.now();
  let usage = { ...prevState.usage };
  let topic: TopicQueueRow | null = null;
  let autoGenerated = false;

  if (ctx.preferredTopicId) {
    topic = await getTopicById(ctx.preferredTopicId);
    if (!topic) {
      throw new Error(
        `Topik yang dipilih (${ctx.preferredTopicId}) tidak ditemukan di antrean.`
      );
    }
  } else {
    topic = await getNextQueuedTopic({
      excludeIds: options?.excludeTopicIds,
      excludeHighRiskTestSlot: true,
    });
  }

  if (!topic) {
    const generated = await autoGenerateTopicIfQueueEmpty();
    topic = generated.topic;
    usage = mergeTokenUsage(usage, generated.usage);
    autoGenerated = true;
  }

  const safety = await evaluateTopicSafety(topic);
  usage = mergeTokenUsage(usage, safety.usage);

  if (safety.result.isHighRisk) {
    const updatedTopic = await updateTopicStatus(topic.id, {
      status: "held",
      risk_level: "high_risk",
      hold_reason: safety.result.reason,
    });

    const nextState: PipelineState = {
      ...prevState,
      topic: updatedTopic,
      safetyCheck: safety.result,
      holdReason: safety.result.reason,
      usage,
    };

    return {
      step: 1,
      name: "Pilih Topik & Safety Gate",
      status: "held",
      message: safety.result.reason,
      durationMs: Date.now() - stepStart,
      shouldStop: true,
      finalRunStatus: "held",
      state: nextState,
      meta: {
        topicId: updatedTopic.id,
        topicTitle: updatedTopic.title,
        safetyLayer: safety.result.layer,
        matchedPattern: safety.result.matchedPattern ?? null,
      },
    };
  }

  const processingTopic = await updateTopicStatus(topic.id, {
    status: "processing",
  });

  const nextState: PipelineState = {
    ...prevState,
    topic: processingTopic,
    safetyCheck: safety.result,
    holdReason: null,
    usage,
  };

  return {
    step: 1,
    name: "Pilih Topik & Safety Gate",
    status: "success",
    message: `Topik dipilih: "${processingTopic.title}" (${CATEGORY_META[processingTopic.category].label}) · lolos Safety Gate 2-lapis.${autoGenerated ? " (Topik baru dibuat otomatis)" : ""}`,
    durationMs: Date.now() - stepStart,
    shouldStop: false,
    state: nextState,
    meta: {
      topicId: processingTopic.id,
      topicTitle: processingTopic.title,
      category: processingTopic.category,
      autoGenerated,
      safetyLayer: safety.result.layer,
    },
  };
}
