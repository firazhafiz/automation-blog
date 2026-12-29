import { config as loadEnv } from "dotenv";
import { syncSatuPersenSitemap } from "../src/lib/pipeline/sitemap-sync";

// Muat .env.local untuk eksekusi lokal (di GitHub Actions variabel sudah tersedia di process.env)
loadEnv({ path: ".env.local" });
loadEnv();

async function main() {
  const force = process.argv.includes("--force");
  console.log(`[sync-sitemap] Memulai sinkronisasi sopan sitemap Satu Persen (force=${force})...`);

  const result = await syncSatuPersenSitemap({ force });

  if (result.skipped) {
    console.log(`[sync-sitemap] Dilewati: ${result.reason}`);
    return;
  }

  console.log(
    `[sync-sitemap] Selesai dalam ${(result.durationMs / 1000).toFixed(1)}s: ` +
      `total URL sitemap=${result.totalSitemapUrls}, ` +
      `artikel /blog=${result.blogArticleUrls}, ` +
      `upserted=${result.upsertedCount}, ` +
      `total di DB=${result.cachedTotal}`
  );
}

main().catch((err) => {
  console.error("[sync-sitemap] Gagal:", err instanceof Error ? err.message : err);
  process.exit(1);
});
