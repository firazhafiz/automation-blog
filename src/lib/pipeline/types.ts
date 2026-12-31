import { z } from "zod";
import type {
  ArticleSection,
  AuditDetails,
  FaqItem,
  InternalLinkItem,
  StepLogEntry,
  TopicQueueRow,
  TriggerType,
  VerifiedReference,
} from "@/lib/db/types";
import type { VerifiedHeroImage } from "./image-finder";

export const PIPELINE_STEPS = [
  { step: 1, key: "topic_safety", name: "Pilih Topik & Safety Gate" },
  { step: 2, key: "dedup", name: "Cek Duplikasi Blog Satu Persen" },
  { step: 3, key: "research", name: "Riset & Verifikasi Sumber Nyata" },
  { step: 4, key: "write", name: "Tulis Artikel (SEO, AEO, GEO)" },
  { step: 5, key: "audit", name: "Audit Kualitas & Perbaikan Otomatis" },
  { step: 6, key: "save", name: "Simpan Artikel & Catat Biaya" },
] as const;

export type PipelineStepNumber = 1 | 2 | 3 | 4 | 5 | 6;

export interface TokenUsageAccumulator {
  inputTokens: number;
  outputTokens: number;
  groundingQueries: number;
}

export interface SafetyCheckResult {
  isHighRisk: boolean;
  layer: "risk_flag" | "regex" | "llm" | "none";
  reason: string;
  matchedPattern?: string;
}

export interface DedupCandidate {
  url: string;
  slug: string;
  title: string;
  source: "satupersen_sitemap" | "internal_miniapp";
  lexicalScore: number;
}

export interface DedupCheckResult {
  isDuplicate: boolean;
  matchedUrl: string | null;
  matchedTitle: string | null;
  reason: string;
  checkedSitemapCount: number;
  checkedInternalCount: number;
  topCandidates: DedupCandidate[];
}

export interface RejectedSource {
  url: string;
  reason: string;
}

export interface ResearchBundle {
  sources: VerifiedReference[];
  researchNotes: string;
  rejectedSources: RejectedSource[];
  queriesUsed: string[];
  heroImage?: VerifiedHeroImage;
}

export const articleSectionSchema = z.object({
  heading: z.string().min(4),
  level: z.union([z.literal(2), z.literal(3)]).default(2),
  paragraphs: z.array(z.string().min(20)).min(1),
  bullets: z.array(z.string().min(5)).optional(),
});

export const faqItemSchema = z.object({
  question: z.string().min(8),
  answer: z.string().min(20),
});

export const internalLinkSchema = z.object({
  anchorText: z.string().min(4),
  url: z.string().url(),
  serviceName: z.string().min(2),
});

export const articleDraftSchema = z.object({
  title: z.string().min(20).max(90),
  metaTitle: z.string().min(20).max(90),
  metaDescription: z.string().min(80).max(200),
  slug: z.string().min(5).max(80),
  primaryKeyword: z.string().min(2),
  searchIntent: z.string().min(10),
  keywords: z.array(z.string().min(2)).min(3).max(8),
  directAnswer: z.string().min(120),
  keyTakeaways: z.array(z.string().min(15)).min(3).max(6),
  sections: z.array(articleSectionSchema).min(4).max(12),
  faq: z.array(faqItemSchema).min(3).max(7),
  internalLinks: z.array(internalLinkSchema).min(1).max(5),
  citedReferenceUrls: z.array(z.string().url()).min(2),
  heroImageAlt: z.string().min(15).max(180),
  heroImageCaption: z.string().min(10).max(220),
  uniqueAngleSummary: z.string().min(20),
});

export type ArticleDraft = z.infer<typeof articleDraftSchema>;

export const scoreDimensionSchema = z.object({
  score: z.number().min(0).max(100),
  summary: z.string().min(15),
  strengths: z.array(z.string().min(5)).min(1).max(5),
  improvements: z.array(z.string().min(5)).max(5),
});

export const llmAuditJudgementSchema = z.object({
  seo: scoreDimensionSchema,
  aeo: scoreDimensionSchema,
  geo: scoreDimensionSchema,
  specificFixInstructions: z.array(z.string()).default([]),
});

export type LlmAuditJudgement = z.infer<typeof llmAuditJudgementSchema>;

export const generatedTopicCandidateSchema = z.object({
  title: z.string().min(15).max(95),
  primary_keyword: z.string().min(3),
  search_intent: z.string().min(15),
  category: z.enum(["kesehatan_mental", "pengembangan_diri", "perusahaan"]),
  reason_selected: z.string().min(20),
  target_service_url: z.string().url(),
});

export type GeneratedTopicCandidate = z.infer<
  typeof generatedTopicCandidateSchema
>;

export interface PipelineState {
  topic?: TopicQueueRow;
  safetyCheck?: SafetyCheckResult;
  dedupResult?: DedupCheckResult;
  research?: ResearchBundle;
  draft?: ArticleDraft;
  jsonLd?: Record<string, unknown>;
  audit?: AuditDetails;
  revisionCount: number;
  holdReason?: string | null;
  savedArticleId?: string;
  savedArticleSlug?: string;
  usage: TokenUsageAccumulator;
}

export interface StepExecutionResult {
  step: PipelineStepNumber;
  name: string;
  status: StepLogEntry["status"];
  message: string;
  durationMs: number;
  /** True jika pipeline harus berhenti lebih awal (misal Safety Gate menahan topik) */
  shouldStop: boolean;
  finalRunStatus?: "success" | "held" | "failed";
  state: PipelineState;
  meta?: Record<string, unknown>;
}

export interface RunContext {
  runId: string;
  triggerType: TriggerType;
  modelName: string;
  preferredTopicId?: string;
  startedAtMs: number;
}

export function createInitialPipelineState(): PipelineState {
  return {
    revisionCount: 0,
    holdReason: null,
    usage: {
      inputTokens: 0,
      outputTokens: 0,
      groundingQueries: 0,
    },
  };
}

export function mergeTokenUsage(
  base: TokenUsageAccumulator,
  delta: Partial<TokenUsageAccumulator>
): TokenUsageAccumulator {
  return {
    inputTokens: base.inputTokens + (delta.inputTokens ?? 0),
    outputTokens: base.outputTokens + (delta.outputTokens ?? 0),
    groundingQueries: base.groundingQueries + (delta.groundingQueries ?? 0),
  };
}

export type { ArticleSection, AuditDetails, FaqItem, InternalLinkItem, VerifiedReference };
