import type { ArticleCategory } from "@/lib/config/satupersen";

export type TopicStatus =
  | "queued"
  | "processing"
  | "completed"
  | "held"
  | "skipped_duplicate";

export type RiskLevel = "normal" | "high_risk";
export type TriggerType = "scheduled" | "manual";
export type RunStatus = "running" | "success" | "held" | "failed";
export type ArticleStatus = "siap_ditinjau" | "ditahan";

export interface TopicQueueRow {
  id: string;
  title: string;
  primary_keyword: string;
  search_intent: string;
  category: ArticleCategory;
  reason_selected: string;
  target_service_url: string;
  status: TopicStatus;
  risk_level: RiskLevel;
  hold_reason: string | null;
  duplicate_of_url: string | null;
  priority: number;
  scheduled_for: string | null;
  created_at: string;
  updated_at: string;
}

export interface StepLogEntry {
  step: number;
  name: string;
  status: "running" | "success" | "held" | "skipped" | "failed";
  message: string;
  durationMs: number;
  timestamp: string;
  meta?: Record<string, unknown>;
}

export interface ArticleSection {
  heading: string;
  level: 2 | 3;
  paragraphs: string[];
  bullets?: string[];
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface VerifiedReference {
  title: string;
  publisher: string;
  url: string;
  excerpt: string;
  httpStatus: number;
  verifiedAt: string;
}

export interface InternalLinkItem {
  anchorText: string;
  url: string;
  serviceName: string;
}

export interface DeterministicCheckItem {
  id: string;
  area: "SEO" | "AEO" | "GEO" | "SAFETY" | "STYLE";
  label: string;
  passed: boolean;
  mandatory: boolean;
  detail: string;
}

export interface AuditScoreDetail {
  score: number;
  summary: string;
  strengths: string[];
  improvements: string[];
}

export interface AuditDetails {
  seo: AuditScoreDetail;
  aeo: AuditScoreDetail;
  geo: AuditScoreDetail;
  deterministicChecks: DeterministicCheckItem[];
  mandatoryFailed: string[];
  overallPassed: boolean;
  revisionNotes?: string[];
}

export interface AutomationRunRow {
  id: string;
  trigger_type: TriggerType;
  status: RunStatus;
  topic_id: string | null;
  article_id: string | null;
  model_name: string;
  current_step: number;
  step_logs: StepLogEntry[];
  pipeline_state: Record<string, unknown>;
  error_message: string | null;
  input_tokens: number;
  output_tokens: number;
  grounding_queries: number;
  estimated_cost_usd: number;
  estimated_cost_idr: number;
  duration_ms: number;
  started_at: string;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArticleRow {
  id: string;
  run_id: string | null;
  topic_id: string | null;
  trigger_type: TriggerType;
  slug: string;
  category: ArticleCategory;
  status: ArticleStatus;
  title: string;
  meta_title: string;
  meta_description: string;
  primary_keyword: string;
  search_intent: string;
  keywords: string[];
  direct_answer: string;
  key_takeaways: string[];
  sections: ArticleSection[];
  faq: FaqItem[];
  references_list: VerifiedReference[];
  internal_links: InternalLinkItem[];
  hero_image_url?: string | null;
  hero_image_credit?: string | null;
  hero_image_alt: string;
  hero_image_caption: string | null;
  json_ld: Record<string, unknown>;
  author_name: string;
  reviewer_name: string;
  has_crisis_disclaimer: boolean;
  word_count: number;
  reading_time_minutes: number;
  content_html: string;
  content_markdown: string;
  seo_score: number;
  aeo_score: number;
  geo_score: number;
  audit_details: AuditDetails;
  revision_count: number;
  hold_reason: string | null;
  published_at: string;
  updated_at: string;
}

export interface ExistingBlogPostRow {
  url: string;
  slug: string;
  inferred_title: string;
  synced_at: string;
}

export interface DemoRateLimitRow {
  id: string;
  client_key: string;
  run_date: string;
  run_count: number;
  updated_at: string;
}
