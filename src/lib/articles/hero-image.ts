import type { ArticleRow } from "@/lib/db/types";
import { CATEGORY_FALLBACK_POOLS } from "@/lib/pipeline/image-finder";

export interface ResolvedHeroImage {
  url: string;
  alt: string;
  caption: string | null;
  credit: string;
  isFallback: boolean;
}

function extractImageFromJsonLd(
  jsonLd: Record<string, unknown> | null | undefined
): string | null {
  if (!jsonLd || !Array.isArray(jsonLd["@graph"])) return null;
  const graph = jsonLd["@graph"] as Record<string, unknown>[];
  const blogNode = graph.find((node) => node?.["@type"] === "BlogPosting");
  if (!blogNode) return null;

  const img = blogNode.image;
  if (typeof img === "string" && img.startsWith("https://")) {
    return img;
  }
  if (
    img &&
    typeof img === "object" &&
    typeof (img as Record<string, unknown>).url === "string"
  ) {
    const url = (img as Record<string, unknown>).url as string;
    if (url.startsWith("https://")) return url;
  }
  return null;
}

function hashSlugToPoolIndex(slug: string, poolSize: number): number {
  let hash = 5381;
  for (let i = 0; i < slug.length; i++) {
    hash = ((hash << 5) + hash + slug.charCodeAt(i)) >>> 0;
  }
  return hash % poolSize;
}

/**
 * Mengambil URL gambar sampul artikel dari kolom database atau JSON-LD.
 * Untuk artikel lama sebelum fitur gambar aktif, memilih foto cadangan unik
 * berdasarkan hash slug sehingga dua artikel tidak tampil dengan gambar identik.
 */
export function resolveArticleHeroImage(
  article: Pick<
    ArticleRow,
    | "slug"
    | "category"
    | "hero_image_url"
    | "hero_image_credit"
    | "hero_image_alt"
    | "hero_image_caption"
    | "json_ld"
  >
): ResolvedHeroImage {
  const directUrl = article.hero_image_url?.trim();
  if (directUrl && directUrl.startsWith("https://")) {
    return {
      url: directUrl,
      alt: article.hero_image_alt,
      caption: article.hero_image_caption,
      credit:
        article.hero_image_credit?.trim() ||
        "Foto editorial bebas hak cipta",
      isFallback: false,
    };
  }

  const jsonLdUrl = extractImageFromJsonLd(article.json_ld);
  if (jsonLdUrl) {
    return {
      url: jsonLdUrl,
      alt: article.hero_image_alt,
      caption: article.hero_image_caption,
      credit:
        article.hero_image_credit?.trim() ||
        "Foto editorial bebas hak cipta",
      isFallback: false,
    };
  }

  const pool = CATEGORY_FALLBACK_POOLS[article.category];
  const fallback = pool[hashSlugToPoolIndex(article.slug, pool.length)];
  return {
    url: fallback.url,
    alt: article.hero_image_alt,
    caption: article.hero_image_caption,
    credit: fallback.credit,
    isFallback: true,
  };
}
