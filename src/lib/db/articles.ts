import type { ArticleCategory } from "@/lib/config/satupersen";
import { getSupabaseAdmin } from "./client";
import type { ArticleRow, ArticleStatus, TriggerType } from "./types";

export type InsertArticleInput = Omit<
  ArticleRow,
  "id" | "published_at" | "updated_at"
> & {
  published_at?: string;
};

export async function listArticles(filters?: {
  category?: ArticleCategory;
  status?: ArticleStatus;
  triggerType?: TriggerType;
  limit?: number;
}): Promise<ArticleRow[]> {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("articles")
    .select("*")
    .order("published_at", { ascending: false });

  if (filters?.category) {
    query = query.eq("category", filters.category);
  }
  if (filters?.status) {
    query = query.eq("status", filters.status);
  }
  if (filters?.triggerType) {
    query = query.eq("trigger_type", filters.triggerType);
  }
  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal memuat daftar artikel: ${error.message}`);
  }
  return (data ?? []) as ArticleRow[];
}

export async function getArticleBySlug(slug: string): Promise<ArticleRow | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal mengambil artikel (${slug}): ${error.message}`);
  }
  return (data as ArticleRow | null) ?? null;
}

export async function getArticleById(id: string): Promise<ArticleRow | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal mengambil artikel (${id}): ${error.message}`);
  }
  return (data as ArticleRow | null) ?? null;
}

export async function listInternalArticleSummaries(): Promise<
  Pick<ArticleRow, "id" | "slug" | "title" | "primary_keyword" | "category">[]
> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("articles")
    .select("id, slug, title, primary_keyword, category")
    .order("published_at", { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat ringkasan artikel internal: ${error.message}`);
  }
  return (data ?? []) as Pick<
    ArticleRow,
    "id" | "slug" | "title" | "primary_keyword" | "category"
  >[];
}

export async function insertArticle(input: InsertArticleInput): Promise<ArticleRow> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("articles")
    .insert(input)
    .select("*")
    .single();

  if (error) {
    throw new Error(`Gagal menyimpan artikel ke database: ${error.message}`);
  }
  return data as ArticleRow;
}

export interface ArticleStatsSummary {
  totalArticles: number;
  readyCount: number;
  heldCount: number;
  scheduledCount: number;
  distinctScheduledDays: number;
  avgSeoScore: number;
  avgAeoScore: number;
  avgGeoScore: number;
  byCategory: Record<ArticleCategory, number>;
}

export async function getArticleStatsSummary(): Promise<ArticleStatsSummary> {
  const articles = await listArticles();
  const ready = articles.filter((a) => a.status === "siap_ditinjau");
  const scheduled = articles.filter((a) => a.trigger_type === "scheduled");

  const scheduledDays = new Set(
    scheduled.map((a) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(a.published_at))
    )
  );

  const avg = (values: number[]) =>
    values.length === 0
      ? 0
      : Math.round(values.reduce((acc, v) => acc + v, 0) / values.length);

  return {
    totalArticles: articles.length,
    readyCount: ready.length,
    heldCount: articles.filter((a) => a.status === "ditahan").length,
    scheduledCount: scheduled.length,
    distinctScheduledDays: scheduledDays.size,
    avgSeoScore: avg(ready.map((a) => a.seo_score)),
    avgAeoScore: avg(ready.map((a) => a.aeo_score)),
    avgGeoScore: avg(ready.map((a) => a.geo_score)),
    byCategory: {
      kesehatan_mental: articles.filter((a) => a.category === "kesehatan_mental").length,
      pengembangan_diri: articles.filter((a) => a.category === "pengembangan_diri").length,
      perusahaan: articles.filter((a) => a.category === "perusahaan").length,
    },
  };
}
