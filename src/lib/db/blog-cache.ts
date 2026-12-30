import { getSupabaseAdmin } from "./client";
import type { ExistingBlogPostRow } from "./types";

export async function countCachedBlogPosts(): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from("existing_blog_posts")
    .select("*", { count: "exact", head: true });

  if (error) {
    throw new Error(`Gagal menghitung cache artikel blog: ${error.message}`);
  }
  return count ?? 0;
}

export async function getLastSitemapSyncTime(): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("existing_blog_posts")
    .select("synced_at")
    .order("syncwed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal mengambil waktu sync sitemap terakhir: ${error.message}`);
  }
  return (data as { synced_at: string } | null)?.synced_at ?? null;
}

export async function upsertBlogPostsBatch(
  rows: Omit<ExistingBlogPostRow, "synced_at">[],
  batchSize = 500
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const syncedAt = new Date().toISOString();
  let inserted = 0;

  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize).map((row) => ({
      ...row,
      synced_at: syncedAt,
    }));

    const { error } = await supabase
      .from("existing_blog_posts")
      .upsert(chunk, { onConflict: "url" });

    if (error) {
      throw new Error(
        `Gagal upsert batch cache blog (${i}..${i + chunk.length}): ${error.message}`
      );
    }
    inserted += chunk.length;
  }

  return inserted;
}

/**
 * Mengambil seluruh cache artikel blog Satu Persen dengan paginasi 1000 baris
 * per halaman agar tidak terpotong batas default PostgREST/Supabase.
 */
export async function listAllCachedBlogPosts(): Promise<ExistingBlogPostRow[]> {
  const supabase = getSupabaseAdmin();
  const pageSize = 1000;
  const allRows: ExistingBlogPostRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("existing_blog_posts")
      .select("url, slug, inferred_title, synced_at")
      .order("url", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`Gagal memuat cache blog Satu Persen: ${error.message}`);
    }

    const batch = (data ?? []) as ExistingBlogPostRow[];
    allRows.push(...batch);
    if (batch.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return allRows;
}
