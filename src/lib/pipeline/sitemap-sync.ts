import {
  isAllowedSatuPersenUrl,
  SATUPERSEN_SITE,
} from "@/lib/config/satupersen";
import {
  countCachedBlogPosts,
  getLastSitemapSyncTime,
  upsertBlogPostsBatch,
} from "@/lib/db/blog-cache";

const USER_AGENT =
  "SatuPersenBlogAutomationDemo/1.0 (+polite-research; respects-robots-txt)";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isSitemapAllowedByRobots(robotsTxt: string): boolean {
  let inWildcardAgent = false;
  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.split("#")[0]?.trim() ?? "";
    if (!line) continue;
    const [directiveRaw, ...rest] = line.split(":");
    const directive = directiveRaw?.trim().toLowerCase();
    const value = rest.join(":").trim();

    if (directive === "user-agent") {
      inWildcardAgent = value === "*";
      continue;
    }

    if (inWildcardAgent && directive === "disallow") {
      if (value === "/" || value === "/blog" || value === "/sitemap.xml") {
        return false;
      }
    }
  }
  return true;
}

function inferTitleFromSlug(slug: string): string {
  return slug
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface SitemapSyncResult {
  skipped: boolean;
  reason?: string;
  totalSitemapUrls: number;
  blogArticleUrls: number;
  upsertedCount: number;
  cachedTotal: number;
  durationMs: number;
}

/**
 * Mengambil daftar URL artikel publik dari https://satupersen.net/sitemap.xml
 * secara sopan (memeriksa robots.txt lebih dulu, jeda 1.5 detik antar request,
 * dan menghindari refresh berulang dalam interval singkat).
 */
export async function syncSatuPersenSitemap(options?: {
  force?: boolean;
  minIntervalHours?: number;
}): Promise<SitemapSyncResult> {
  const startedAt = Date.now();
  const minIntervalHours = options?.minIntervalHours ?? 20;

  if (!options?.force) {
    const [cachedCount, lastSynced] = await Promise.all([
      countCachedBlogPosts(),
      getLastSitemapSyncTime(),
    ]);

    if (cachedCount > 0 && lastSynced) {
      const ageHours =
        (Date.now() - new Date(lastSynced).getTime()) / (1000 * 60 * 60);
      if (ageHours < minIntervalHours) {
        return {
          skipped: true,
          reason: `Cache sitemap masih segar (${ageHours.toFixed(1)} jam lalu, ${cachedCount} artikel).`,
          totalSitemapUrls: 0,
          blogArticleUrls: cachedCount,
          upsertedCount: 0,
          cachedTotal: cachedCount,
          durationMs: Date.now() - startedAt,
        };
      }
    }
  }

  // 1. Baca dan patuhi robots.txt terlebih dahulu
  const robotsRes = await fetch(SATUPERSEN_SITE.robotsUrl, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(15_000),
  });
  if (!robotsRes.ok) {
    throw new Error(
      `Gagal membaca robots.txt Satu Persen (HTTP ${robotsRes.status}).`
    );
  }
  const robotsTxt = await robotsRes.text();
  if (!isSitemapAllowedByRobots(robotsTxt)) {
    throw new Error(
      "Akses /blog atau /sitemap.xml tidak diizinkan oleh robots.txt Satu Persen."
    );
  }

  // 2. Beri jeda sopan antar permintaan
  await sleep(1500);

  // 3. Ambil sitemap.xml publik
  const sitemapRes = await fetch(SATUPERSEN_SITE.sitemapUrl, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/xml,text/xml;q=0.9,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (!sitemapRes.ok) {
    throw new Error(
      `Gagal membaca sitemap.xml Satu Persen (HTTP ${sitemapRes.status}).`
    );
  }
  const sitemapXml = await sitemapRes.text();

  // 4. Ekstrak dan filter khusus URL artikel /blog/<slug> (bukan /tag/ atau /author)
  const rawLocs = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) =>
    m[1].trim()
  );

  const uniqueByUrl = new Map<
    string,
    { url: string; slug: string; inferred_title: string }
  >();

  for (const url of rawLocs) {
    if (!url.startsWith(`${SATUPERSEN_SITE.blogUrl}/`)) continue;
    if (!isAllowedSatuPersenUrl(url)) continue;

    const restPath = url.slice(`${SATUPERSEN_SITE.blogUrl}/`.length).replace(/\/+$/, "");
    if (!restPath) continue;
    if (
      restPath === "author" ||
      restPath.startsWith("author/") ||
      restPath.startsWith("tag/") ||
      restPath.startsWith("page/")
    ) {
      continue;
    }

    // Pastikan berupa slug artikel satu segmen
    if (restPath.includes("/")) continue;

    const slug = decodeURIComponent(restPath).toLowerCase();
    uniqueByUrl.set(url, {
      url,
      slug,
      inferred_title: inferTitleFromSlug(slug),
    });
  }

  const rows = [...uniqueByUrl.values()];
  if (rows.length === 0) {
    throw new Error("Tidak ada URL artikel /blog/... yang ditemukan di sitemap.xml.");
  }

  const upsertedCount = await upsertBlogPostsBatch(rows, 500);
  const cachedTotal = await countCachedBlogPosts();

  return {
    skipped: false,
    totalSitemapUrls: rawLocs.length,
    blogArticleUrls: rows.length,
    upsertedCount,
    cachedTotal,
    durationMs: Date.now() - startedAt,
  };
}
