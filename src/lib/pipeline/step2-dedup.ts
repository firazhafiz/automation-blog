import { z } from "zod";
import { generateJsonWithGemini } from "@/lib/ai/gemini";
import { listInternalArticleSummaries } from "@/lib/db/articles";
import { listAllCachedBlogPosts } from "@/lib/db/blog-cache";
import { updateTopicStatus } from "@/lib/db/topics";
import type { TopicQueueRow } from "@/lib/db/types";
import { syncSatuPersenSitemap } from "./sitemap-sync";
import {
  mergeTokenUsage,
  type DedupCandidate,
  type DedupCheckResult,
  type PipelineState,
  type RunContext,
  type StepExecutionResult,
  type TokenUsageAccumulator,
} from "./types";

const STOPWORDS = new Set([
  "dan",
  "yang",
  "di",
  "ke",
  "dari",
  "untuk",
  "pada",
  "dengan",
  "dalam",
  "atau",
  "ini",
  "itu",
  "apa",
  "cara",
  "bagaimana",
  "kenapa",
  "mengapa",
  "kapan",
  "bisa",
  "agar",
  "supaya",
  "kamu",
  "anda",
  "kita",
  "mereka",
  "satu",
  "persen",
  "perlu",
  "saat",
  "tentang",
  "tips",
  "panduan",
  "mengatasi",
  "menghadapi",
  "tanda",
  "gejala",
  "adalah",
  "sebagai",
  "bagi",
  "para",
  "lebih",
  "tidak",
  "bukan",
]);

const llmDedupSchema = z.object({
  isDuplicate: z.boolean(),
  matchedUrl: z.string().nullable(),
  matchedTitle: z.string().nullable(),
  reason: z.string().min(10),
});

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(input: string): string[] {
  const words = normalizeText(input).split(" ").filter(Boolean);
  const filtered = words.filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  return filtered.length > 0 ? filtered : words;
}

function slugifyPhrase(input: string): string {
  return normalizeText(input).replace(/\s+/g, "-");
}

function computeLexicalScore(
  topicTitle: string,
  primaryKeyword: string,
  candidateSlug: string,
  candidateTitle: string
): number {
  const normalizedKeyword = normalizeText(primaryKeyword);
  const normalizedTitle = normalizeText(topicTitle);
  const normalizedCand = normalizeText(`${candidateSlug} ${candidateTitle}`);
  const keywordSlug = slugifyPhrase(primaryKeyword);
  const titleSlug = slugifyPhrase(topicTitle);

  if (
    candidateSlug.toLowerCase() === titleSlug ||
    (keywordSlug.length >= 12 && candidateSlug.toLowerCase() === keywordSlug)
  ) {
    return 1.0;
  }

  if (
    normalizedKeyword.length >= 10 &&
    normalizedCand.includes(normalizedKeyword)
  ) {
    return 0.92;
  }

  const queryTokens = new Set([
    ...tokenize(normalizedTitle),
    ...tokenize(normalizedKeyword),
  ]);
  const candTokens = new Set(tokenize(normalizedCand));

  if (queryTokens.size === 0 || candTokens.size === 0) return 0;

  let intersection = 0;
  for (const token of queryTokens) {
    if (candTokens.has(token)) {
      intersection++;
    }
  }
  if (intersection === 0) return 0;

  const recall = intersection / queryTokens.size;
  const jaccard = intersection / (queryTokens.size + candTokens.size - intersection);

  return Number((recall * 0.65 + jaccard * 0.35).toFixed(3));
}

/**
 * Mengecek duplikasi topik terhadap cache seluruh blog Satu Persen (sitemap.xml)
 * serta artikel internal yang sudah pernah dibuat di Mini App.
 */
export async function checkTopicDuplication(
  topic: Pick<TopicQueueRow, "title" | "primary_keyword" | "search_intent" | "category">
): Promise<{
  result: DedupCheckResult;
  usage: TokenUsageAccumulator;
}> {
  const zeroUsage: TokenUsageAccumulator = {
    inputTokens: 0,
    outputTokens: 0,
    groundingQueries: 0,
  };

  let cachedPosts = await listAllCachedBlogPosts();
  if (cachedPosts.length === 0) {
    await syncSatuPersenSitemap({ force: true });
    cachedPosts = await listAllCachedBlogPosts();
  }

  const internalArticles = await listInternalArticleSummaries();

  const scored: DedupCandidate[] = [];

  for (const post of cachedPosts) {
    const score = computeLexicalScore(
      topic.title,
      topic.primary_keyword,
      post.slug,
      post.inferred_title
    );
    if (score > 0.12) {
      scored.push({
        url: post.url,
        slug: post.slug,
        title: post.inferred_title,
        source: "satupersen_sitemap",
        lexicalScore: score,
      });
    }
  }

  for (const art of internalArticles) {
    const score = computeLexicalScore(
      topic.title,
      topic.primary_keyword,
      art.slug,
      `${art.title} ${art.primary_keyword}`
    );
    if (score > 0.12) {
      scored.push({
        url: `/articles/${art.slug}`,
        slug: art.slug,
        title: art.title,
        source: "internal_miniapp",
        lexicalScore: score,
      });
    }
  }

  scored.sort((a, b) => b.lexicalScore - a.lexicalScore);
  const topCandidates = scored.slice(0, 15);

  // Jika tidak ada kandidat yang memiliki kemiripan leksikal berarti -> lolos cepat tanpa boros token
  if (topCandidates.length === 0) {
    return {
      result: {
        isDuplicate: false,
        matchedUrl: null,
        matchedTitle: null,
        reason: `Tidak ditemukan artikel serupa di ${cachedPosts.length} URL blog Satu Persen maupun ${internalArticles.length} artikel internal Mini App.`,
        checkedSitemapCount: cachedPosts.length,
        checkedInternalCount: internalArticles.length,
        topCandidates: [],
      },
      usage: zeroUsage,
    };
  }

  // Shortcut deterministik untuk kecocokan persis slug/judul
  const exactMatch = topCandidates[0];
  if (exactMatch && exactMatch.lexicalScore >= 0.95) {
    return {
      result: {
        isDuplicate: true,
        matchedUrl: exactMatch.url,
        matchedTitle: exactMatch.title,
        reason: `Topik/slug identik dengan artikel yang sudah ada (${exactMatch.source === "satupersen_sitemap" ? "Blog Satu Persen" : "Mini App"}): "${exactMatch.title}" (${exactMatch.url}).`,
        checkedSitemapCount: cachedPosts.length,
        checkedInternalCount: internalArticles.length,
        topCandidates,
      },
      usage: zeroUsage,
    };
  }

  // Verifikasi semantik dengan Gemini terhadap top 15 kandidat paling mirip
  const candidateLines = topCandidates
    .map(
      (c, idx) =>
        `${idx + 1}. [${c.source}] "${c.title}" | url: ${c.url} (skor leksikal: ${c.lexicalScore})`
    )
    .join("\n");

  const llmRes = await generateJsonWithGemini({
    label: "step2-dedup-semantic",
    temperature: 0.1,
    maxOutputTokens: 768,
    systemInstruction:
      "Kamu adalah SEO Editor Satu Persen yang mencegah duplikasi dan kanibalisasi keyword. Tandai isDuplicate=true HANYA jika sudah ada artikel dengan topik utama dan maksud pencarian (search intent) yang sama persis atau sangat tumpang tindih. Jika topiknya berbeda konsep secara jelas (misalnya 'high-functioning anxiety' BERBEDA dari 'high-functioning depression', atau 'decision fatigue' BERBEDA dari 'zoom fatigue', atau panduan umum 'model Kirkpatrick' BERBEDA dari promosi event kota tertentu), maka isDuplicate=false.",
    prompt: `Cek apakah kandidat topik baru ini duplikat / kanibalisasi dari salah satu artikel yang sudah ada:

Kandidat Topik Baru:
- Judul: ${topic.title}
- Keyword Utama: ${topic.primary_keyword}
- Search Intent: ${topic.search_intent}
- Kategori: ${topic.category}

Top ${topCandidates.length} Artikel Paling Mirip di Database:
${candidateLines}

Kembalikan JSON persis:
{
  "isDuplicate": true atau false,
  "matchedUrl": "URL artikel yang paling duplikat jika isDuplicate=true, atau null jika false",
  "matchedTitle": "Judul artikel yang paling duplikat jika isDuplicate=true, atau null jika false",
  "reason": "Penjelasan singkat dan objektif dalam Bahasa Indonesia"
}`,
    schema: llmDedupSchema,
  });

  return {
    result: {
      isDuplicate: llmRes.data.isDuplicate,
      matchedUrl: llmRes.data.isDuplicate ? llmRes.data.matchedUrl : null,
      matchedTitle: llmRes.data.isDuplicate ? llmRes.data.matchedTitle : null,
      reason: llmRes.data.reason,
      checkedSitemapCount: cachedPosts.length,
      checkedInternalCount: internalArticles.length,
      topCandidates,
    },
    usage: llmRes.usage,
  };
}

export async function runStep2Deduplication(
  _ctx: RunContext,
  prevState: PipelineState
): Promise<StepExecutionResult> {
  const stepStart = Date.now();
  const topic = prevState.topic;

  if (!topic) {
    throw new Error("Step 2 memerlukan topik hasil Step 1, tetapi state.topic kosong.");
  }

  const dedup = await checkTopicDuplication(topic);
  const usage = mergeTokenUsage(prevState.usage, dedup.usage);

  if (dedup.result.isDuplicate) {
    await updateTopicStatus(topic.id, {
      status: "skipped_duplicate",
      duplicate_of_url: dedup.result.matchedUrl,
      hold_reason: dedup.result.reason,
    });

    return {
      step: 2,
      name: "Cek Duplikasi Blog Satu Persen",
      status: "skipped",
      message: `Terdeteksi duplikasi dengan ${dedup.result.matchedUrl ?? "artikel yang sudah ada"}: ${dedup.result.reason}`,
      durationMs: Date.now() - stepStart,
      shouldStop: true,
      finalRunStatus: "held",
      state: {
        ...prevState,
        dedupResult: dedup.result,
        holdReason: `Topik duplikat: ${dedup.result.reason}`,
        usage,
      },
      meta: {
        isDuplicate: true,
        matchedUrl: dedup.result.matchedUrl,
        checkedSitemapCount: dedup.result.checkedSitemapCount,
        checkedInternalCount: dedup.result.checkedInternalCount,
      },
    };
  }

  return {
    step: 2,
    name: "Cek Duplikasi Blog Satu Persen",
    status: "success",
    message: `Lolos cek duplikasi terhadap ${dedup.result.checkedSitemapCount.toLocaleString("id-ID")} artikel blog Satu Persen & ${dedup.result.checkedInternalCount} artikel Mini App. ${dedup.result.reason}`,
    durationMs: Date.now() - stepStart,
    shouldStop: false,
    state: {
      ...prevState,
      dedupResult: dedup.result,
      usage,
    },
    meta: {
      isDuplicate: false,
      checkedSitemapCount: dedup.result.checkedSitemapCount,
      checkedInternalCount: dedup.result.checkedInternalCount,
      topCandidatesCount: dedup.result.topCandidates.length,
    },
  };
}
