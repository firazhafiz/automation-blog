import { generateJsonWithGemini } from "@/lib/ai/gemini";
import { CATEGORY_META } from "@/lib/config/satupersen";
import type { AuditDetails, TopicQueueRow } from "@/lib/db/types";
import {
  computeDraftWordCount,
  renderArticleBodyHtml,
} from "@/lib/export/html";
import { buildArticleJsonLd } from "@/lib/export/jsonld";
import { generateArticleDraft } from "./step4-write";
import {
  llmAuditJudgementSchema,
  mergeTokenUsage,
  type ArticleDraft,
  type LlmAuditJudgement,
  type PipelineState,
  type ResearchBundle,
  type RunContext,
  type StepExecutionResult,
  type TokenUsageAccumulator,
} from "./types";
import { runDeterministicValidators } from "./validators";

const MIN_PASSING_SCORE = 80;
const MAX_AUTO_REVISIONS = 2;

async function evaluateDraftWithLlmJudge(params: {
  draft: ArticleDraft;
  topic: TopicQueueRow;
  research: ResearchBundle;
  deterministicSummary: string;
}): Promise<{
  judgement: LlmAuditJudgement;
  usage: TokenUsageAccumulator;
}> {
  const { draft, topic, research, deterministicSummary } = params;
  const catMeta = CATEGORY_META[topic.category];

  const sectionsPreview = draft.sections
    .map(
      (s) =>
        `[H${s.level}] ${s.heading}\n${s.paragraphs.join("\n")}${
          s.bullets?.length ? `\n- ${s.bullets.join("\n- ")}` : ""
        }`
    )
    .join("\n\n");

  const sourcesText = research.sources
    .map((s) => `- ${s.title} (${s.publisher}) | ${s.url}\n  Abstrak: ${s.excerpt}`)
    .join("\n");

  const res = await generateJsonWithGemini({
    label: "step5-llm-judge",
    temperature: 0.15,
    maxOutputTokens: 2048,
    systemInstruction:
      "Kamu adalah Chief Editorial Auditor (SEO, AEO, GEO & Etika Psikologi) untuk Satu Persen. Nilai artikel secara objektif, jujur, dan spesifik dalam Bahasa Indonesia yang mudah dipahami oleh pembaca non-teknis (tim Finance, Business, dan Editor). Jangan memberi nilai 100 secara asal — berikan skor realistis 0-100 disertai alasan kuat.",
    prompt: `Audit kualitas editorial artikel berikut untuk kategori "${catMeta.label}":

TARGET TOPIK:
- Judul target: ${topic.title}
- Keyword utama: ${topic.primary_keyword}
- Search intent: ${topic.search_intent}
- Aturan gaya bahasa: ${catMeta.toneGuidance}

HASIL PEMERIKSAAN DETERMINISTIK (KODE):
${deterministicSummary}

SUMBER TERVERIFIKASI STEP 3:
${sourcesText}

ISI DRAF ARTIKEL:
- Title / Meta Title: ${draft.title}
- Meta Description: ${draft.metaDescription}
- Slug: ${draft.slug}
- Direct Answer: ${draft.directAnswer}
- Key Takeaways: ${draft.keyTakeaways.join(" | ")}
- Sudut Pandang Unik: ${draft.uniqueAngleSummary}
- Internal Links: ${draft.internalLinks.map((l) => `${l.anchorText} -> ${l.url}`).join("; ")}
- FAQ (${draft.faq.length}): ${draft.faq.map((f) => `Q: ${f.question} A: ${f.answer}`).join(" | ")}

BADAN ARTIKEL:
${sectionsPreview.slice(0, 7500)}

KRITERIA PENILAIAN:
1. SEO (0-100): kesesuaian search intent, kealamian penggunaan keyword (tanpa stuffing), kualitas judul & meta description, kerapian struktur heading, dan relevansi internal link.
2. AEO (0-100): kejelasan jawaban langsung 40-60 kata di awal (mudah diambil sebagai featured snippet), relevansi heading pertanyaan, dan ketajaman jawaban FAQ.
3. GEO (0-100): kekuatan sitasi terhadap abstrak sumber nyata (tanpa halusinasi), kejelasan definisi/fakta, nilai tambah sudut pandang unik (bukan artikel generik), serta kenyamanan baca & empati gaya bahasa.

Kembalikan HANYA JSON valid:
{
  "seo": {
    "score": 85,
    "summary": "Ringkasan 1-2 kalimat alasan skor SEO",
    "strengths": ["kelebihan 1", "kelebihan 2"],
    "improvements": ["saran perbaikan singkat (boleh kosong jika sudah sangat baik)"]
  },
  "aeo": {
    "score": 88,
    "summary": "Ringkasan 1-2 kalimat alasan skor AEO",
    "strengths": ["kelebihan 1", "kelebihan 2"],
    "improvements": []
  },
  "geo": {
    "score": 84,
    "summary": "Ringkasan 1-2 kalimat alasan skor GEO",
    "strengths": ["kelebihan 1", "kelebihan 2"],
    "improvements": []
  },
  "specificFixInstructions": ["instruksi perbaikan konkret jika ada skor < 80 atau kekurangan penting"]
}`,
    schema: llmAuditJudgementSchema,
  });

  return { judgement: res.data, usage: res.usage };
}

export interface EvaluateAndReviseResult {
  finalDraft: ArticleDraft;
  jsonLd: Record<string, unknown>;
  audit: AuditDetails;
  revisionCount: number;
  passed: boolean;
  holdReason: string | null;
  usage: TokenUsageAccumulator;
}

/**
 * Menjalankan audit hibrida (50% deterministik + 50% LLM-as-a-Judge) dan
 * memperbaiki draf secara otomatis hingga 2 kali jika gagal syarat wajib atau skor < 80.
 */
export async function auditAndAutoReviseDraft(params: {
  draft: ArticleDraft;
  topic: TopicQueueRow;
  research: ResearchBundle;
  maxRevisions?: number;
}): Promise<EvaluateAndReviseResult> {
  const { topic, research } = params;
  const maxRevisions = params.maxRevisions ?? MAX_AUTO_REVISIONS;

  let currentDraft = params.draft;
  let revisionCount = 0;
  const revisionNotes: string[] = [];
  let usage: TokenUsageAccumulator = {
    inputTokens: 0,
    outputTokens: 0,
    groundingQueries: 0,
  };

  while (true) {
    const nowIso = new Date().toISOString();
    const wordCount = computeDraftWordCount(currentDraft);
    const jsonLd = buildArticleJsonLd({
      draft: currentDraft,
      category: topic.category,
      references: research.sources,
      publishedAtIso: nowIso,
      updatedAtIso: nowIso,
      wordCount,
      heroImageUrl: research.heroImage?.url,
    });

    const renderedHtml = renderArticleBodyHtml({
      draft: currentDraft,
      category: topic.category,
      references: research.sources,
      jsonLd,
      publishedAtIso: nowIso,
      updatedAtIso: nowIso,
      heroImageUrl: research.heroImage?.url,
      heroImageCredit: research.heroImage?.credit,
    });

    const det = runDeterministicValidators({
      draft: currentDraft,
      category: topic.category,
      verifiedSources: research.sources,
      jsonLd,
      renderedHtml,
    });

    const detSummary = det.checks
      .map(
        (c) =>
          `- [${c.passed ? "LULUS" : "GAGAL"}${c.mandatory ? " WAJIB" : ""}] (${c.area}) ${c.label}: ${c.detail}`
      )
      .join("\n");

    const { judgement, usage: judgeUsage } = await evaluateDraftWithLlmJudge({
      draft: currentDraft,
      topic,
      research,
      deterministicSummary: detSummary,
    });
    usage = mergeTokenUsage(usage, judgeUsage);

    const hybridSeo = Math.round(
      det.deterministicScores.seo * 0.5 + judgement.seo.score * 0.5
    );
    const hybridAeo = Math.round(
      det.deterministicScores.aeo * 0.5 + judgement.aeo.score * 0.5
    );
    const hybridGeo = Math.round(
      det.deterministicScores.geo * 0.5 + judgement.geo.score * 0.5
    );

    const lowScores: string[] = [];
    if (hybridSeo < MIN_PASSING_SCORE) lowScores.push(`SEO (${hybridSeo} < ${MIN_PASSING_SCORE})`);
    if (hybridAeo < MIN_PASSING_SCORE) lowScores.push(`AEO (${hybridAeo} < ${MIN_PASSING_SCORE})`);
    if (hybridGeo < MIN_PASSING_SCORE) lowScores.push(`GEO (${hybridGeo} < ${MIN_PASSING_SCORE})`);

    const overallPassed =
      det.mandatoryFailed.length === 0 && lowScores.length === 0;

    const auditDetails: AuditDetails = {
      seo: {
        score: hybridSeo,
        summary: judgement.seo.summary,
        strengths: judgement.seo.strengths,
        improvements: judgement.seo.improvements,
      },
      aeo: {
        score: hybridAeo,
        summary: judgement.aeo.summary,
        strengths: judgement.aeo.strengths,
        improvements: judgement.aeo.improvements,
      },
      geo: {
        score: hybridGeo,
        summary: judgement.geo.summary,
        strengths: judgement.geo.strengths,
        improvements: judgement.geo.improvements,
      },
      deterministicChecks: det.checks,
      mandatoryFailed: det.mandatoryFailed,
      overallPassed,
      revisionNotes: [...revisionNotes],
    };

    if (overallPassed || revisionCount >= maxRevisions) {
      const holdReason = overallPassed
        ? null
        : [
            det.mandatoryFailed.length > 0
              ? `Syarat wajib belum terpenuhi setelah ${revisionCount}x revisi otomatis: ${det.mandatoryFailed.join("; ")}`
              : null,
            lowScores.length > 0
              ? `Skor masih di bawah ambang batas (${MIN_PASSING_SCORE}): ${lowScores.join(", ")}`
              : null,
          ]
            .filter(Boolean)
            .join(" | ");

      return {
        finalDraft: currentDraft,
        jsonLd,
        audit: auditDetails,
        revisionCount,
        passed: overallPassed,
        holdReason,
        usage,
      };
    }

    // Jalankan perbaikan otomatis (Auto-Revise)
    revisionCount += 1;
    const combinedFeedback = [
      ...det.fixInstructions,
      ...judgement.specificFixInstructions,
    ].filter((item, idx, arr) => item.trim().length > 0 && arr.indexOf(item) === idx);

    if (combinedFeedback.length === 0) {
      combinedFeedback.push(
        `Tingkatkan kualitas ${lowScores.join(", ")} agar seluruh skor mencapai ≥ ${MIN_PASSING_SCORE}.`
      );
    }

    revisionNotes.push(
      `Revisi otomatis #${revisionCount}: ${combinedFeedback.slice(0, 4).join(" | ")}`
    );

    const revised = await generateArticleDraft({
      topic,
      research,
      revisionFeedback: combinedFeedback,
      previousDraft: currentDraft,
    });
    usage = mergeTokenUsage(usage, revised.usage);
    currentDraft = revised.draft;
  }
}

export async function runStep5Audit(
  _ctx: RunContext,
  prevState: PipelineState
): Promise<StepExecutionResult> {
  const stepStart = Date.now();
  const topic = prevState.topic;
  const research = prevState.research;
  const draft = prevState.draft;

  if (!topic || !research || !draft) {
    throw new Error(
      "Step 5 memerlukan topik, hasil riset, dan draf artikel dari langkah sebelumnya."
    );
  }

  const result = await auditAndAutoReviseDraft({
    draft,
    topic,
    research,
  });
  const usage = mergeTokenUsage(prevState.usage, result.usage);

  const scoreLine = `SEO ${result.audit.seo.score}/100, AEO ${result.audit.aeo.score}/100, GEO ${result.audit.geo.score}/100`;
  const message = result.passed
    ? `Lulus audit kualitas (${scoreLine})${result.revisionCount > 0 ? ` setelah ${result.revisionCount}× perbaikan otomatis` : " pada percobaan pertama"}.`
    : `Artikel ditahan setelah ${result.revisionCount}× revisi otomatis (${scoreLine}): ${result.holdReason}`;

  return {
    step: 5,
    name: "Audit Kualitas & Perbaikan Otomatis",
    status: result.passed ? "success" : "held",
    message,
    durationMs: Date.now() - stepStart,
    // Tetap lanjut ke Step 6 agar artikel (baik siap_ditinjau maupun ditahan) tersimpan di Mini App beserta alasan jelas
    shouldStop: false,
    state: {
      ...prevState,
      draft: result.finalDraft,
      jsonLd: result.jsonLd,
      audit: result.audit,
      revisionCount: result.revisionCount,
      holdReason: result.holdReason,
      usage,
    },
    meta: {
      seoScore: result.audit.seo.score,
      aeoScore: result.audit.aeo.score,
      geoScore: result.audit.geo.score,
      revisionCount: result.revisionCount,
      passed: result.passed,
      mandatoryFailedCount: result.audit.mandatoryFailed.length,
    },
  };
}
