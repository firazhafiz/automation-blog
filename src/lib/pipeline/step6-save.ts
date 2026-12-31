import { computeRunCost } from "@/lib/ai/cost";
import {
  CATEGORY_META,
  SATUPERSEN_EDITORIAL,
} from "@/lib/config/satupersen";
import { getArticleBySlug, insertArticle } from "@/lib/db/articles";
import { updateRun } from "@/lib/db/runs";
import { updateTopicStatus } from "@/lib/db/topics";
import {
  buildExportableHtmlDocument,
  computeDraftWordCount,
  computeReadingTimeMinutes,
} from "@/lib/export/html";
import { buildArticleJsonLd } from "@/lib/export/jsonld";
import { buildExportableMarkdown } from "@/lib/export/markdown";
import type {
  PipelineState,
  RunContext,
  StepExecutionResult,
} from "./types";

async function ensureUniqueSlug(baseSlug: string): Promise<string> {
  const existing = await getArticleBySlug(baseSlug);
  if (!existing) return baseSlug;

  for (let i = 2; i <= 20; i++) {
    const candidate = `${baseSlug}-${i}`.slice(0, 60);
    const hit = await getArticleBySlug(candidate);
    if (!hit) return candidate;
  }

  const suffix = Date.now().toString(36).slice(-4);
  return `${baseSlug.slice(0, 54)}-${suffix}`;
}

export async function runStep6Save(
  ctx: RunContext,
  prevState: PipelineState
): Promise<StepExecutionResult> {
  const stepStart = Date.now();
  const { topic, research, draft, audit } = prevState;

  if (!topic || !research || !draft || !audit) {
    throw new Error(
      "Step 6 memerlukan topik, hasil riset, draf artikel, dan hasil audit dari langkah sebelumnya."
    );
  }

  const uniqueSlug = await ensureUniqueSlug(draft.slug);
  const finalDraft = { ...draft, slug: uniqueSlug };
  const nowIso = new Date().toISOString();
  const wordCount = computeDraftWordCount(finalDraft);
  const readingTimeMinutes = computeReadingTimeMinutes(wordCount);
  const catMeta = CATEGORY_META[topic.category];

  const citedRefs = research.sources.filter((s) =>
    finalDraft.citedReferenceUrls.includes(s.url)
  );
  const finalRefs = citedRefs.length >= 2 ? citedRefs : research.sources;

  const heroImageUrl = research.heroImage?.url ?? null;
  const heroImageCredit = research.heroImage?.credit ?? null;

  const jsonLd = buildArticleJsonLd({
    draft: finalDraft,
    category: topic.category,
    references: finalRefs,
    publishedAtIso: nowIso,
    updatedAtIso: nowIso,
    wordCount,
    heroImageUrl: heroImageUrl ?? undefined,
  });

  const articleStatus = audit.overallPassed ? "siap_ditinjau" : "ditahan";

  const contentHtml = buildExportableHtmlDocument({
    draft: finalDraft,
    category: topic.category,
    references: finalRefs,
    jsonLd,
    publishedAtIso: nowIso,
    updatedAtIso: nowIso,
    status: articleStatus,
    heroImageUrl: heroImageUrl ?? undefined,
    heroImageCredit: heroImageCredit ?? undefined,
  });

  const contentMarkdown = buildExportableMarkdown({
    draft: finalDraft,
    category: topic.category,
    references: finalRefs,
    jsonLd,
    publishedAtIso: nowIso,
    updatedAtIso: nowIso,
    status: articleStatus,
    seoScore: audit.seo.score,
    aeoScore: audit.aeo.score,
    geoScore: audit.geo.score,
    heroImageUrl: heroImageUrl ?? undefined,
    heroImageCredit: heroImageCredit ?? undefined,
  });

  const savedArticle = await insertArticle({
    run_id: ctx.runId,
    topic_id: topic.id,
    trigger_type: ctx.triggerType,
    slug: finalDraft.slug,
    category: topic.category,
    status: articleStatus,
    title: finalDraft.title,
    meta_title: finalDraft.metaTitle,
    meta_description: finalDraft.metaDescription,
    primary_keyword: finalDraft.primaryKeyword,
    search_intent: finalDraft.searchIntent,
    keywords: finalDraft.keywords,
    direct_answer: finalDraft.directAnswer,
    key_takeaways: finalDraft.keyTakeaways,
    sections: finalDraft.sections,
    faq: finalDraft.faq,
    references_list: finalRefs,
    internal_links: finalDraft.internalLinks,
    hero_image_url: heroImageUrl,
    hero_image_credit: heroImageCredit,
    hero_image_alt: finalDraft.heroImageAlt,
    hero_image_caption: finalDraft.heroImageCaption,
    json_ld: jsonLd,
    author_name: SATUPERSEN_EDITORIAL.defaultAuthorName,
    reviewer_name: SATUPERSEN_EDITORIAL.mandatoryReviewerPlaceholder,
    has_crisis_disclaimer: catMeta.requiresCrisisDisclaimer,
    word_count: wordCount,
    reading_time_minutes: readingTimeMinutes,
    content_html: contentHtml,
    content_markdown: contentMarkdown,
    seo_score: audit.seo.score,
    aeo_score: audit.aeo.score,
    geo_score: audit.geo.score,
    audit_details: audit,
    revision_count: prevState.revisionCount,
    hold_reason: articleStatus === "ditahan" ? prevState.holdReason ?? null : null,
    published_at: nowIso,
  });

  await updateTopicStatus(topic.id, {
    status: articleStatus === "siap_ditinjau" ? "completed" : "held",
    hold_reason: articleStatus === "ditahan" ? prevState.holdReason ?? null : null,
  });

  const cost = computeRunCost(prevState.usage, ctx.modelName);
  const totalDurationMs = Math.max(1, Date.now() - ctx.startedAtMs);
  const finalRunStatus = articleStatus === "siap_ditinjau" ? "success" : "held";

  const nextState: PipelineState = {
    ...prevState,
    draft: finalDraft,
    jsonLd,
    savedArticleId: savedArticle.id,
    savedArticleSlug: savedArticle.slug,
  };

  await updateRun(ctx.runId, {
    status: finalRunStatus,
    topic_id: topic.id,
    article_id: savedArticle.id,
    current_step: 6,
    pipeline_state: nextState as unknown as Record<string, unknown>,
    input_tokens: prevState.usage.inputTokens,
    output_tokens: prevState.usage.outputTokens,
    grounding_queries: prevState.usage.groundingQueries,
    estimated_cost_usd: cost.totalCostUsd,
    estimated_cost_idr: cost.totalCostIdr,
    duration_ms: totalDurationMs,
    finished_at: nowIso,
  });

  return {
    step: 6,
    name: "Simpan Artikel & Catat Biaya",
    status: articleStatus === "siap_ditinjau" ? "success" : "held",
    message: `Artikel "${savedArticle.title}" disimpan dengan status "${articleStatus === "siap_ditinjau" ? "siap ditinjau" : "ditahan"}" (slug: ${savedArticle.slug}, estimasi biaya: Rp${cost.totalCostIdr.toLocaleString("id-ID")}).`,
    durationMs: Date.now() - stepStart,
    shouldStop: true,
    finalRunStatus,
    state: nextState,
    meta: {
      articleId: savedArticle.id,
      slug: savedArticle.slug,
      articleStatus,
      estimatedCostIdr: cost.totalCostIdr,
      estimatedCostUsd: cost.totalCostUsd,
      totalDurationMs,
    },
  };
}
