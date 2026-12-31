import type { ArticleCategory } from "@/lib/config/satupersen";

export interface VerifiedHeroImage {
  url: string;
  credit: string;
  sourceUrl: string;
  license: string;
  provider: "unsplash" | "openverse" | "wikimedia" | "fallback";
}

const HTTP_USER_AGENT =
  "SatuBlogAutomationDemo/1.0 (+https://automation-blog-navy.vercel.app; editorial-cover-finder)";

/**
 * Pool foto editorial cadangan bebas hak cipta (Unsplash License, 4 foto unik per kategori)
 * terverifikasi HTTP 200 image/jpeg agar artikel pada kategori sama tetap memiliki foto berbeda.
 */
export const CATEGORY_FALLBACK_POOLS: Record<
  ArticleCategory,
  VerifiedHeroImage[]
> = {
  kesehatan_mental: [
    {
      url: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Jared Rice di Unsplash",
      sourceUrl: "https://unsplash.com/photos/NTyBbu66_SI",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1499209974431-9dddcece7f88?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Anthony Tran di Unsplash",
      sourceUrl: "https://unsplash.com/photos/vXymirxr5ac",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Lesly Juarez di Unsplash",
      sourceUrl: "https://unsplash.com/photos/DFtjXYd5Pto",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Kike Vega di Unsplash",
      sourceUrl: "https://unsplash.com/photos/F2qh3yjz6Jk",
      license: "Unsplash License",
      provider: "fallback",
    },
  ],
  pengembangan_diri: [
    {
      url: "https://images.unsplash.com/photo-1484480974693-6ca0a78fb36b?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Glenn Carstens-Peters di Unsplash",
      sourceUrl: "https://unsplash.com/photos/RLw-UC03Gwc",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Aaron Burden di Unsplash",
      sourceUrl: "https://unsplash.com/photos/xG8IQMqMITM",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Andrew Neel di Unsplash",
      sourceUrl: "https://unsplash.com/photos/cckf4TsHAuw",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Green Chameleon di Unsplash",
      sourceUrl: "https://unsplash.com/photos/s9CC2SKySJM",
      license: "Unsplash License",
      provider: "fallback",
    },
  ],
  perusahaan: [
    {
      url: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Jason Goodman di Unsplash",
      sourceUrl: "https://unsplash.com/photos/Oalh2MojUuk",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Annie Spratt di Unsplash",
      sourceUrl: "https://unsplash.com/photos/QckxruozjRg",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Christina @ wocintechchat.com di Unsplash",
      sourceUrl: "https://unsplash.com/photos/vzfgh3RAPzM",
      license: "Unsplash License",
      provider: "fallback",
    },
    {
      url: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=1200&q=80",
      credit: "Foto oleh Campaign Creators di Unsplash",
      sourceUrl: "https://unsplash.com/photos/gMsnXqILjp4",
      license: "Unsplash License",
      provider: "fallback",
    },
  ],
};

function normalizeImageUrl(url: string): string {
  return url.trim().replace(/\/+$/, "").toLowerCase();
}

function sanitizeImageQuery(raw: string, category: ArticleCategory): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length >= 4) {
    return cleaned.split(" ").slice(0, 4).join(" ");
  }
  switch (category) {
    case "kesehatan_mental":
      return "calm journaling morning";
    case "pengembangan_diri":
      return "office laptop notebook";
    case "perusahaan":
      return "team workshop meeting";
  }
}

async function verifyImageUrlReachable(url: string): Promise<boolean> {
  if (!url.startsWith("https://")) return false;
  if (/\.(svg|gif|tif|tiff|bmp)(\?|$)/i.test(url)) return false;

  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: {
        "User-Agent": HTTP_USER_AGENT,
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(4_500),
    });

    if (res.ok) {
      const ct = (res.headers.get("content-type") ?? "").toLowerCase();
      if (ct.startsWith("image/") && !ct.includes("svg")) {
        return true;
      }
    }

    if (res.status === 405 || res.status === 403) {
      const getRes = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": HTTP_USER_AGENT,
          Range: "bytes=0-1024",
          Accept: "image/*",
        },
        signal: AbortSignal.timeout(4_500),
      });
      if (getRes.ok || getRes.status === 206) {
        const ct = (getRes.headers.get("content-type") ?? "").toLowerCase();
        return ct.startsWith("image/") && !ct.includes("svg");
      }
    }

    return false;
  } catch {
    return false;
  }
}

interface UnsplashSearchResponse {
  results?: {
    urls?: { regular?: string };
    links?: { html?: string };
    width?: number;
    height?: number;
    user?: { name?: string };
  }[];
}

async function searchUnsplashOfficial(
  query: string
): Promise<VerifiedHeroImage[]> {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY?.trim();
  if (!accessKey) return [];

  try {
    const url =
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}` +
      `&orientation=landscape&content_filter=high&per_page=8`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        "User-Agent": HTTP_USER_AGENT,
      },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as UnsplashSearchResponse;
    const candidates: VerifiedHeroImage[] = [];
    for (const item of data.results ?? []) {
      const imgUrl = item.urls?.regular;
      if (!imgUrl) continue;
      const creator = item.user?.name?.trim() || "Kontributor";
      candidates.push({
        url: imgUrl,
        credit: `Foto oleh ${creator} di Unsplash`,
        sourceUrl: item.links?.html || "https://unsplash.com",
        license: "Unsplash License",
        provider: "unsplash",
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

interface OpenverseResponse {
  results?: {
    url?: string;
    thumbnail?: string;
    creator?: string | null;
    license?: string;
    license_version?: string;
    foreign_landing_url?: string;
    width?: number;
    height?: number;
    filetype?: string | null;
    source?: string;
  }[];
}

async function searchOpenverse(query: string): Promise<VerifiedHeroImage[]> {
  try {
    const url =
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}` +
      `&license_type=commercial&aspect_ratio=wide&size=large,medium&mature=false&page_size=10`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": HTTP_USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as OpenverseResponse;
    const candidates: VerifiedHeroImage[] = [];

    for (const item of data.results ?? []) {
      const rawUrl = item.url?.trim();
      if (!rawUrl || !rawUrl.startsWith("https://")) continue;
      const ft = (item.filetype ?? "").toLowerCase();
      if (ft === "svg" || ft === "gif") continue;
      if (item.width && item.height && item.width < item.height) continue;
      if (item.width && item.width < 700) continue;

      const creator = item.creator?.trim() || "Kontributor Openverse";
      const licenseCode = item.license
        ? item.license.toUpperCase()
        : "CC BY";
      const licenseLabel = item.license_version
        ? `${licenseCode} ${item.license_version}`
        : licenseCode;

      candidates.push({
        url: rawUrl,
        credit: `Foto oleh ${creator} (${licenseLabel}, Openverse)`,
        sourceUrl: item.foreign_landing_url || rawUrl,
        license: licenseLabel,
        provider: "openverse",
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

interface WikimediaResponse {
  query?: {
    pages?: Record<
      string,
      {
        title?: string;
        imageinfo?: {
          thumburl?: string;
          url?: string;
          descriptionurl?: string;
          mime?: string;
          width?: number;
          height?: number;
          extmetadata?: {
            Artist?: { value?: string };
            LicenseShortName?: { value?: string };
          };
        }[];
      }
    >;
  };
}

function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function searchWikimediaCommons(
  query: string
): Promise<VerifiedHeroImage[]> {
  try {
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
      `&gsrnamespace=6&gsrlimit=8&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}` +
      `&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=1200&format=json`;
    const res = await fetch(url, {
      headers: { "User-Agent": HTTP_USER_AGENT },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as WikimediaResponse;
    const pages = Object.values(data.query?.pages ?? {});
    const candidates: VerifiedHeroImage[] = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      const mime = (info.mime ?? "").toLowerCase();
      if (!mime.includes("jpeg") && !mime.includes("webp") && !mime.includes("png")) {
        continue;
      }
      if (!info.width || !info.height || info.width < 800 || info.width <= info.height) {
        continue;
      }
      const imgUrl = info.thumburl || info.url;
      if (!imgUrl || !imgUrl.startsWith("https://")) continue;

      const artistRaw = info.extmetadata?.Artist?.value ?? "";
      const artist = stripHtmlTags(artistRaw).slice(0, 60) || "Kontributor Wikimedia";
      const license =
        stripHtmlTags(info.extmetadata?.LicenseShortName?.value ?? "") ||
        "CC BY-SA";

      candidates.push({
        url: imgUrl,
        credit: `Foto oleh ${artist} (${license}, Wikimedia Commons)`,
        sourceUrl: info.descriptionurl || imgUrl,
        license,
        provider: "wikimedia",
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

/**
 * Mencari 1 foto editorial lanskap bebas hak cipta yang unik (belum dipakai
 * oleh artikel lain di database) dan memverifikasi bahwa URL gambar aktif.
 */
export async function findVerifiedCoverImage(params: {
  visualQueryEn: string;
  category: ArticleCategory;
  excludeUrls?: Iterable<string>;
}): Promise<VerifiedHeroImage> {
  const query = sanitizeImageQuery(params.visualQueryEn, params.category);
  const excludedSet = new Set<string>(
    [...(params.excludeUrls ?? [])].map((u) => normalizeImageUrl(u))
  );

  const isUnused = (cand: VerifiedHeroImage) =>
    !excludedSet.has(normalizeImageUrl(cand.url));

  // 1. Jika UNSPLASH_ACCESS_KEY tersedia, prioritaskan Unsplash resmi
  const unsplashCandidates = (await searchUnsplashOfficial(query)).filter(
    isUnused
  );
  for (const cand of unsplashCandidates.slice(0, 4)) {
    if (await verifyImageUrlReachable(cand.url)) {
      return cand;
    }
  }

  // 2. Openverse (publik, gratis, CC0/CC-BY komersial) + Wikimedia Commons paralel
  const shortQuery = query.split(" ").slice(0, 2).join(" ");
  let [openverseCandidates, wikimediaCandidates] = await Promise.all([
    searchOpenverse(query),
    searchWikimediaCommons(query),
  ]);

  openverseCandidates = openverseCandidates.filter(isUnused);
  wikimediaCandidates = wikimediaCandidates.filter(isUnused);

  // Jika kueri terlalu sempit atau semua hasil sudah pernah dipakai, coba ulang dengan 2 kata kunci inti
  if (
    openverseCandidates.length === 0 &&
    wikimediaCandidates.length === 0 &&
    shortQuery !== query
  ) {
    const [retryOv, retryWm] = await Promise.all([
      searchOpenverse(shortQuery),
      searchWikimediaCommons(shortQuery),
    ]);
    openverseCandidates = retryOv.filter(isUnused);
    wikimediaCandidates = retryWm.filter(isUnused);
  }

  const combined = [
    ...openverseCandidates.slice(0, 5),
    ...wikimediaCandidates.slice(0, 4),
  ];

  for (const cand of combined) {
    if (await verifyImageUrlReachable(cand.url)) {
      return cand;
    }
  }

  // 3. Cadangan terverifikasi Unsplash unik sesuai kategori (pilih yang belum pernah dipakai)
  const categoryPool = CATEGORY_FALLBACK_POOLS[params.category];
  const unusedCategoryFallback = categoryPool.find(isUnused);
  if (unusedCategoryFallback) {
    return unusedCategoryFallback;
  }

  // 4. Jika seluruh foto di kategori tersebut sudah terpakai, ambil dari pool kategori lain yang belum dipakai
  const allFallbacks = Object.values(CATEGORY_FALLBACK_POOLS).flat();
  const unusedAnyFallback = allFallbacks.find(isUnused);
  return unusedAnyFallback ?? categoryPool[0];
}
