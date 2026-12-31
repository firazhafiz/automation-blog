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

/**
 * Mengambil seluruh URL foto sampul yang sudah pernah dipakai artikel lain
 * agar sistem tidak pernah memilih gambar duplikat.
 */
export async function listUsedHeroImageUrls(): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const urls = new Set<string>();

  const extractFromJsonLd = (jsonLd: unknown) => {
    if (!jsonLd || typeof jsonLd !== "object") return;
    const graph = (jsonLd as Record<string, unknown>)["@graph"];
    if (!Array.isArray(graph)) return;
    for (const node of graph) {
      if (!node || typeof node !== "object") continue;
      if ((node as Record<string, unknown>)["@type"] !== "BlogPosting") continue;
      const img = (node as Record<string, unknown>).image;
      if (typeof img === "string" && img.startsWith("https://")) {
        urls.add(img.trim());
      } else if (
        img &&
        typeof img === "object" &&
        typeof (img as Record<string, unknown>).url === "string"
      ) {
        const u = ((img as Record<string, unknown>).url as string).trim();
        if (u.startsWith("https://")) urls.add(u);
      }
    }
  };

  const { data, error } = await supabase
    .from("articles")
    .select("hero_image_url, json_ld");

  if (error && /hero_image_url/i.test(error.message)) {
    const fallback = await supabase.from("articles").select("json_ld");
    for (const row of fallback.data ?? []) {
      extractFromJsonLd((row as { json_ld?: unknown }).json_ld);
    }
    return [...urls];
  }

  for (const row of data ?? []) {
    const r = row as { hero_image_url?: string | null; json_ld?: unknown };
    if (r.hero_image_url?.trim().startsWith("https://")) {
      urls.add(r.hero_image_url.trim());
    }
    extractFromJsonLd(r.json_ld);
  }

  return [...urls];
}

export async function insertArticle(input: InsertArticleInput): Promise<ArticleRow> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("articles")
    .insert(input)
    .select("*")
    .single();

  if (error) {
    // Fallback aman bila kolom hero_image_url/hero_image_credit belum ditambahkan di Supabase
    if (
      /hero_image_url|hero_image_credit/i.test(error.message) &&
      ("hero_image_url" in input || "hero_image_credit" in input)
    ) {
      const legacyInput = { ...input };
      delete legacyInput.hero_image_url;
      delete legacyInput.hero_image_credit;

      const retry = await supabase
        .from("articles")
        .insert(legacyInput)
        .select("*")
        .single();

      if (!retry.error && retry.data) {
        return retry.data as ArticleRow;
      }
    }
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
