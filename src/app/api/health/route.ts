import { NextResponse } from "next/server";
import { getEnvHealth } from "@/lib/config/env";
import {
  countCachedBlogPosts,
  getLastSitemapSyncTime,
} from "@/lib/db/blog-cache";
import { listTopics } from "@/lib/db/topics";
import { getArticleStatsSummary } from "@/lib/db/articles";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnvHealth();

  if (!env.hasSupabaseConfig) {
    return NextResponse.json(
      {
        ok: false,
        mode: "demo",
        env,
        database: {
          connected: false,
          error: "SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.",
        },
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  try {
    const [cachedBlogPosts, lastSitemapSync, topics, articleStats] =
      await Promise.all([
        countCachedBlogPosts(),
        getLastSitemapSyncTime(),
        listTopics(),
        getArticleStatsSummary(),
      ]);

    return NextResponse.json({
      ok: true,
      mode: "demo",
      noindex: true,
      env,
      database: {
        connected: true,
        cachedBlogPosts,
        lastSitemapSync,
        queuedTopics: topics.filter((t) => t.status === "queued").length,
        totalTopics: topics.length,
        articles: articleStats,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        mode: "demo",
        env,
        database: {
          connected: false,
          error: err instanceof Error ? err.message : "Database error",
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
