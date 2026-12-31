import { z } from "zod";
import {
  generateJsonWithGemini,
  researchWithGoogleSearch,
} from "@/lib/ai/gemini";
import { listUsedHeroImageUrls } from "@/lib/db/articles";
import type { TopicQueueRow, VerifiedReference } from "@/lib/db/types";
import { findVerifiedCoverImage } from "./image-finder";
import {
  mergeTokenUsage,
  type PipelineState,
  type RejectedSource,
  type ResearchBundle,
  type RunContext,
  type StepExecutionResult,
  type TokenUsageAccumulator,
} from "./types";

const HTTP_USER_AGENT =
  "SatuPersenBlogAutomationDemo/1.0 (+research-verifier; mailto:demo@example.com)";

const queryPlanSchema = z.object({
  academicQueriesEn: z.array(z.string().min(3)).min(2).max(3),
  broaderFallbackQueryEn: z.string().min(3),
  imageSearchQueryEn: z.string().min(3).max(80).default("calm desk notebook morning light"),
});

const relevanceSynthesisSchema = z.object({
  selectedUrls: z.array(z.string().url()).min(1).max(5),
  researchNotes: z.string().min(80),
});

interface RawSourceCandidate {
  title: string;
  publisher: string;
  url: string;
  excerpt: string;
  year?: number;
  channel: "google_grounding" | "pubmed" | "openalex" | "crossref";
}

function reconstructOpenAlexAbstract(
  invertedIndex?: Record<string, number[]> | null
): string {
  if (!invertedIndex) return "";
  const positioned: [number, string][] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      positioned.push([pos, word]);
    }
  }
  positioned.sort((a, b) => a[0] - b[0]);
  return positioned
    .map(([, w]) => w)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeVerifiedUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    for (const key of [
      "error",
      "code",
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_content",
      "fbclid",
      "gclid",
    ]) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

const OFF_TOPIC_POPULATION_TERMS = [
  "autism",
  "asperger",
  "down syndrome",
  "mice",
  "murine",
  "rats",
  "rodent",
  "zebrafish",
  "neonatal",
  "infants",
  "toddlers",
  "alzheimer",
  "parkinson",
  "cancer patients",
  "chemotherapy",
];

function isOffTopicPopulation(
  topicText: string,
  candidateTitle: string,
  candidateExcerpt: string
): boolean {
  const topicLower = topicText.toLowerCase();
  const candLower = `${candidateTitle} ${candidateExcerpt}`.toLowerCase();
  return OFF_TOPIC_POPULATION_TERMS.some(
    (term) => candLower.includes(term) && !topicLower.includes(term)
  );
}

function cleanSnippet(text: string, maxLen = 420): string {
  const cleaned = text
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).replace(/\s+\S*$/, "")}...`;
}

async function searchPubMed(query: string): Promise<RawSourceCandidate[]> {
  try {
    const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=5&sort=relevance&term=${encodeURIComponent(query)}`;
    const searchRes = await fetch(searchUrl, {
      headers: { "User-Agent": HTTP_USER_AGENT },
      signal: AbortSignal.timeout(6_000),
    });
    if (!searchRes.ok) return [];
    const searchJson = (await searchRes.json()) as {
      esearchresult?: { idlist?: string[] };
    };
    const ids = searchJson.esearchresult?.idlist ?? [];
    if (ids.length === 0) return [];

    const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`;
    const summaryRes = await fetch(summaryUrl, {
      headers: { "User-Agent": HTTP_USER_AGENT },
      signal: AbortSignal.timeout(6_000),
    });
    if (!summaryRes.ok) return [];
    const summaryJson = (await summaryRes.json()) as {
      result?: Record<
        string,
        {
          uid?: string;
          title?: string;
          fulljournalname?: string;
          source?: string;
          pubdate?: string;
          authors?: { name?: string }[];
        }
      >;
    };

    // Ambil abstrak teks ringkas via efetch XML untuk mendukung klaim nyata
    const abstractMap = new Map<string, string>();
    try {
      const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&id=${ids.join(",")}`;
      const fetchRes = await fetch(fetchUrl, {
        headers: { "User-Agent": HTTP_USER_AGENT },
        signal: AbortSignal.timeout(6_000),
      });
      if (fetchRes.ok) {
        const xml = await fetchRes.text();
        const articleBlocks = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/g) ?? [];
        for (const block of articleBlocks) {
          const pmid = block.match(/<PMID[^>]*>(\d+)<\/PMID>/)?.[1];
          const absParts = [...block.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g)].map(
            (m) => m[1]
          );
          if (pmid && absParts.length > 0) {
            abstractMap.set(pmid, cleanSnippet(absParts.join(" "), 500));
          }
        }
      }
    } catch {
      // Abstrak opsional bila efetch timeout; metadata judul + jurnal tetap dipakai
    }

    const candidates: RawSourceCandidate[] = [];
    for (const id of ids) {
      const item = summaryJson.result?.[id];
      if (!item?.title) continue;
      const yearMatch = item.pubdate?.match(/\b(19|20)\d{2}\b/);
      const year = yearMatch ? Number(yearMatch[0]) : undefined;
      const firstAuthor = item.authors?.[0]?.name ?? "PubMed Author";
      const journal = item.fulljournalname || item.source || "PubMed / NIH";
      const abstractText = abstractMap.get(id);

      candidates.push({
        title: item.title.replace(/\.$/, "").trim(),
        publisher: `${journal}${year ? ` (${year})` : ""} — ${firstAuthor} et al.`,
        url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
        excerpt:
          abstractText ||
          `Artikel jurnal peer-reviewed di ${journal} (${item.pubdate ?? "terindeks PubMed/NIH"}).`,
        year,
        channel: "pubmed",
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

interface OpenAlexWork {
  title?: string;
  publication_year?: number;
  cited_by_count?: number;
  doi?: string;
  abstract_inverted_index?: Record<string, number[]> | null;
  primary_location?: {
    landing_page_url?: string | null;
    source?: { display_name?: string | null } | null;
  } | null;
  open_access?: { oa_url?: string | null } | null;
  authorships?: { author?: { display_name?: string | null } | null }[];
}

async function searchOpenAlex(query: string): Promise<RawSourceCandidate[]> {
  try {
    const url =
      `https://api.openalex.org/works?search=${encodeURIComponent(query)}` +
      `&filter=has_abstract:true,publication_year:>2012&sort=relevance_score:desc&per-page=6`;
    const res = await fetch(url, {
      headers: { "User-Agent": HTTP_USER_AGENT },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: OpenAlexWork[] };
    const candidates: RawSourceCandidate[] = [];

    for (const work of data.results ?? []) {
      const title = work.title?.trim();
      const targetUrl =
        work.primary_location?.landing_page_url ||
        work.open_access?.oa_url ||
        work.doi;
      if (!title || !targetUrl || !targetUrl.startsWith("http")) continue;
      // Hindari PDF mentah agar link sumber nyaman dibuka pembaca di browser
      if (targetUrl.toLowerCase().endsWith(".pdf")) continue;

      const abstractText = reconstructOpenAlexAbstract(work.abstract_inverted_index);
      if (abstractText.length < 60) continue;

      const sourceName =
        work.primary_location?.source?.display_name || "OpenAlex Scholarly Journal";
      const author = work.authorships?.[0]?.author?.display_name ?? "Peneliti";
      const year = work.publication_year;

      candidates.push({
        title,
        publisher: `${sourceName}${year ? ` (${year})` : ""} — ${author}`,
        url: targetUrl,
        excerpt: cleanSnippet(abstractText, 500),
        year,
        channel: "openalex",
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

async function searchCrossRef(query: string): Promise<RawSourceCandidate[]> {
  try {
    const url = `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=5&select=DOI,title,container-title,published,abstract,author,URL`;
    const res = await fetch(url, {
      headers: { "User-Agent": HTTP_USER_AGENT },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      message?: {
        items?: {
          title?: string[];
          "container-title"?: string[];
          URL?: string;
          abstract?: string;
          published?: { "date-parts"?: number[][] };
          author?: { family?: string; given?: string }[];
        }[];
      };
    };

    const candidates: RawSourceCandidate[] = [];
    for (const item of json.message?.items ?? []) {
      const title = item.title?.[0]?.trim();
      const targetUrl = item.URL?.trim();
      if (!title || !targetUrl) continue;
      const journal = item["container-title"]?.[0] || "CrossRef Academic Journal";
      const year = item.published?.["date-parts"]?.[0]?.[0];
      const author = item.author?.[0]?.family || "Peneliti";
      candidates.push({
        title,
        publisher: `${journal}${year ? ` (${year})` : ""} — ${author}`,
        url: targetUrl,
        excerpt: item.abstract
          ? cleanSnippet(item.abstract, 480)
          : `Publikasi ilmiah terindeks DOI pada ${journal}${year ? ` (${year})` : ""}.`,
        year,
        channel: "crossref",
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

/**
 * Memverifikasi bahwa URL kandidat benar-benar bisa dibuka (HTTP 200 OK),
 * menyelesaikan redirect ke URL final bersih (bukan redirect sementara),
 * dan menolak halaman 404/soft-404.
 */
async function verifyCandidateUrl(candidate: RawSourceCandidate): Promise<{
  verified?: VerifiedReference;
  rejected?: RejectedSource;
}> {
  try {
    const res = await fetch(candidate.url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(5_000),
    });

    const finalUrl = res.url || candidate.url;
    if (res.status !== 200) {
      return {
        rejected: {
          url: candidate.url,
          reason: `HTTP ${res.status} (tidak dapat dibuka publik)`,
        },
      };
    }

    // Tolak jika masih tersangkut di URL redirect internal Google
    if (finalUrl.includes("vertexaisearch.cloud.google.com")) {
      return {
        rejected: {
          url: candidate.url,
          reason: "Redirect Google Grounding tidak mengarah ke URL sumber final",
        },
      };
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return {
        rejected: {
          url: finalUrl,
          reason: `Tipe konten bukan halaman web (${contentType || "unknown"})`,
        },
      };
    }

    // Baca sebagian kecil HTML untuk deteksi soft-404
    const htmlChunk = (await res.text()).slice(0, 6000);
    const titleMatch = htmlChunk.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    if (/404|page not found|access denied|just a moment/i.test(titleMatch)) {
      return {
        rejected: {
          url: finalUrl,
          reason: `Halaman tidak dapat diakses pembaca (${titleMatch.trim().slice(0, 60)})`,
        },
      };
    }

    return {
      verified: {
        title: candidate.title,
        publisher: candidate.publisher,
        url: sanitizeVerifiedUrl(finalUrl),
        excerpt: candidate.excerpt,
        httpStatus: res.status,
        verifiedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      rejected: {
        url: candidate.url,
        reason: err instanceof Error ? err.message.slice(0, 100) : "Fetch error",
      },
    };
  }
}

async function verifyCandidatesList(
  candidates: RawSourceCandidate[],
  targetCount = 5
): Promise<{ verified: VerifiedReference[]; rejected: RejectedSource[] }> {
  const seenUrls = new Set<string>();
  const uniqueCandidates = candidates.filter((c) => {
    const key = c.url.replace(/\/+$/, "").toLowerCase();
    if (seenUrls.has(key)) return false;
    seenUrls.add(key);
    return true;
  });

  const verified: VerifiedReference[] = [];
  const rejected: RejectedSource[] = [];
  const seenFinalUrls = new Set<string>();

  // Verifikasi secara paralel dalam batch 6 sekaligus agar selesai cepat (< 6 detik)
  for (let i = 0; i < uniqueCandidates.length && verified.length < targetCount; i += 6) {
    const batch = uniqueCandidates.slice(i, i + 6);
    const results = await Promise.all(batch.map((c) => verifyCandidateUrl(c)));

    for (const r of results) {
      if (r.verified) {
        const normFinal = r.verified.url.replace(/\/+$/, "").toLowerCase();
        if (!seenFinalUrls.has(normFinal)) {
          seenFinalUrls.add(normFinal);
          verified.push(r.verified);
        }
      } else if (r.rejected) {
        rejected.push(r.rejected);
      }
    }
  }

  return { verified, rejected };
}

/**
 * Menjalankan riset sumber tepercaya (anti-halusinasi) dengan verifikasi HTTP 200
 * untuk setiap tautan referensi.
 */
export async function researchVerifiedSources(
  topic: Pick<TopicQueueRow, "title" | "primary_keyword" | "search_intent" | "category">
): Promise<{
  bundle: ResearchBundle;
  usage: TokenUsageAccumulator;
}> {
  let usage: TokenUsageAccumulator = {
    inputTokens: 0,
    outputTokens: 0,
    groundingQueries: 0,
  };

  // 1. Rencanakan kueri pencarian ilmiah presisi (Bahasa Inggris untuk PubMed/OpenAlex/CrossRef)
  const planRes = await generateJsonWithGemini({
    label: "step3-query-plan",
    temperature: 0.2,
    maxOutputTokens: 512,
    systemInstruction:
      "Kamu adalah Research Librarian psikologi & manajemen. Buat kueri pencarian akademis/jurnal berbahasa Inggris yang presisi (3-6 kata per kueri) untuk PubMed dan OpenAlex. ATURAN PENTING: Jika topik memakai istilah psikologi populer non-DSM (misal 'high-functioning anxiety' atau 'Sunday scaries'), JANGAN memakai frasa 'high functioning' mentah (karena di jurnal medis itu merujuk pada autisme) — terjemahkan ke istilah ilmiah dewasa yang akurat seperti 'generalized anxiety disorder perfectionism adults', 'subthreshold anxiety workplace functioning', atau 'cognitive behavioral therapy anxiety adults'.",
    prompt: `Buat kueri riset akademis Bahasa Inggris untuk topik artikel berikut:
- Judul: ${topic.title}
- Keyword: ${topic.primary_keyword}
- Kategori: ${topic.category}
- Search Intent: ${topic.search_intent}

Kembalikan JSON:
{
  "academicQueriesEn": ["kueri ilmiah spesifik 1", "kueri ilmiah spesifik 2"],
  "broaderFallbackQueryEn": "kueri ilmiah cadangan yang relevan dengan audiens dewasa/pekerja",
  "imageSearchQueryEn": "2-3 kata visual bahasa Inggris yang sederhana untuk foto sampul editorial sesuai topik (misal: calm journaling desk, office focus laptop, team workshop meeting)"
}`,
    schema: queryPlanSchema,
  });
  usage = mergeTokenUsage(usage, planRes.usage);

  const queriesUsed = [...planRes.data.academicQueriesEn];
  const rawCandidates: RawSourceCandidate[] = [];

  // 2A. Opsional: Google Search Grounding (aktif jika ENABLE_GEMINI_GROUNDING=true / Paid Tier)
  if (process.env.ENABLE_GEMINI_GROUNDING === "true") {
    try {
      const grounded = await researchWithGoogleSearch({
        label: "step3-google-grounding",
        systemInstruction:
          "Cari 3-5 sumber kredibel (WHO, APA, Kemenkes, NIMH, HBR, Gallup, SHRM, atau jurnal ilmiah) terkait topik.",
        prompt: `Cari sumber kredibel dan fakta utama untuk topik: "${topic.title}" (${topic.primary_keyword}).`,
      });
      usage = mergeTokenUsage(usage, grounded.usage);
      for (const chunk of grounded.chunks) {
        rawCandidates.push({
          title: chunk.title || topic.title,
          publisher: "Sumber Web Terverifikasi (Google Search Grounding)",
          url: chunk.uri,
          excerpt: cleanSnippet(grounded.text, 400),
          channel: "google_grounding",
        });
      }
    } catch {
      // Fallback mulus ke API riset akademis gratis bila Free Tier (429)
    }
  }

  // 2B. Riset paralel pada API ilmiah resmi (PubMed/NIH + OpenAlex) sekaligus cari foto sampul unik bebas hak cipta
  const primaryQuery = planRes.data.academicQueriesEn[0];
  const secondaryQuery = planRes.data.academicQueriesEn[1] ?? primaryQuery;

  const usedImageUrls = await listUsedHeroImageUrls().catch(() => []);

  const [pm1, oa1, oa2, heroImage] = await Promise.all([
    topic.category === "perusahaan"
      ? Promise.resolve<RawSourceCandidate[]>([])
      : searchPubMed(primaryQuery),
    searchOpenAlex(primaryQuery),
    searchOpenAlex(secondaryQuery),
    findVerifiedCoverImage({
      visualQueryEn: planRes.data.imageSearchQueryEn,
      category: topic.category,
      excludeUrls: usedImageUrls,
    }),
  ]);

  // Prioritaskan PubMed untuk kesehatan mental (selalu HTTP 200 & bebas paywall)
  const topicTextForFilter = `${topic.title} ${topic.primary_keyword} ${topic.search_intent}`;
  const filteredRaw = [...pm1, ...oa1, ...oa2].filter(
    (c) => !isOffTopicPopulation(topicTextForFilter, c.title, c.excerpt)
  );
  rawCandidates.push(...filteredRaw);

  // 3. Verifikasi HTTP 200 pada kandidat
  const initialVerification = await verifyCandidatesList(rawCandidates, 6);
  const verified = initialVerification.verified;
  let rejected = initialVerification.rejected;

  // Fallback jika sumber HTTP 200 masih < 3: perluas ke PubMed/OpenAlex/CrossRef dengan query cadangan
  if (verified.length < 3) {
    queriesUsed.push(planRes.data.broaderFallbackQueryEn);
    const [fbPm, fbOa, fbCr] = await Promise.all([
      searchPubMed(planRes.data.broaderFallbackQueryEn),
      searchOpenAlex(planRes.data.broaderFallbackQueryEn),
      searchCrossRef(primaryQuery),
    ]);
    const filteredFb = [...fbPm, ...fbOa, ...fbCr].filter(
      (c) => !isOffTopicPopulation(topicTextForFilter, c.title, c.excerpt)
    );
    const extra = await verifyCandidatesList(filteredFb, 6 - verified.length);
    const existingUrls = new Set(verified.map((v) => v.url));
    for (const item of extra.verified) {
      if (!existingUrls.has(item.url)) {
        existingUrls.add(item.url);
        verified.push(item);
      }
    }
    rejected = [...rejected, ...extra.rejected];
  }

  if (verified.length < 2) {
    throw new Error(
      `Hanya ditemukan ${verified.length} sumber eksternal terverifikasi HTTP 200 (minimal 2 wajib). Ditolak: ${rejected.length} URL.`
    );
  }

  // 4. Pilih sumber paling relevan & sintesis catatan riset faktual berbasis abstrak nyata
  const sourceCatalogText = verified
    .map(
      (s, idx) =>
        `[${idx + 1}] URL: ${s.url}\nJudul: ${s.title}\nPenerbit: ${s.publisher}\nKutipan Abstrak: ${s.excerpt}`
    )
    .join("\n\n");

  const synthRes = await generateJsonWithGemini({
    label: "step3-synthesize-research",
    temperature: 0.2,
    maxOutputTokens: 1536,
    systemInstruction:
      "Kamu adalah Research Analyst untuk Satu Persen. Pilih 2 hingga 4 sumber yang PALING RELEVAN dari daftar sumber terverifikasi HTTP 200 yang diberikan, lalu rangkum temuan faktualnya dalam Bahasa Indonesia. DILARANG KERAS mengarang URL baru, angka, atau temuan di luar abstrak yang diberikan.",
    prompt: `Topik artikel: "${topic.title}" (keyword: "${topic.primary_keyword}", kategori: ${topic.category}).

Daftar Sumber Terverifikasi HTTP 200:
${sourceCatalogText}

Kembalikan JSON:
{
  "selectedUrls": ["salin persis 2-4 URL paling relevan dari daftar di atas"],
  "researchNotes": "Ringkasan poin fakta, definisi, dan temuan studi dalam Bahasa Indonesia (150-300 kata) yang 100% bersumber dari abstrak di atas, sebutkan penerbit/penulis dan tahunnya."
}`,
    schema: relevanceSynthesisSchema,
  });
  usage = mergeTokenUsage(usage, synthRes.usage);

  const selectedSet = new Set(synthRes.data.selectedUrls);
  let finalSources = verified.filter((s) => selectedSet.has(s.url));
  if (finalSources.length < 2) {
    finalSources = verified.slice(0, Math.min(4, verified.length));
  }

  return {
    bundle: {
      sources: finalSources,
      researchNotes: synthRes.data.researchNotes.trim(),
      rejectedSources: rejected.slice(0, 10),
      queriesUsed,
      heroImage,
    },
    usage,
  };
}

export async function runStep3Research(
  _ctx: RunContext,
  prevState: PipelineState
): Promise<StepExecutionResult> {
  const stepStart = Date.now();
  const topic = prevState.topic;

  if (!topic) {
    throw new Error("Step 3 memerlukan topik dari Step 1, tetapi state.topic kosong.");
  }

  const { bundle, usage: stepUsage } = await researchVerifiedSources(topic);
  const usage = mergeTokenUsage(prevState.usage, stepUsage);

  return {
    step: 3,
    name: "Riset & Verifikasi Sumber Nyata",
    status: "success",
    message: `Berhasil memverifikasi ${bundle.sources.length} sumber rujukan aktif dan 1 foto sampul bebas hak cipta (${bundle.rejectedSources.length} tautan tidak valid disaring otomatis).`,
    durationMs: Date.now() - stepStart,
    shouldStop: false,
    state: {
      ...prevState,
      research: bundle,
      usage,
    },
    meta: {
      verifiedCount: bundle.sources.length,
      rejectedCount: bundle.rejectedSources.length,
      verifiedUrls: bundle.sources.map((s) => s.url),
      queriesUsed: bundle.queriesUsed,
      heroImageProvider: bundle.heroImage?.provider ?? "fallback",
      heroImageUrl: bundle.heroImage?.url ?? null,
    },
  };
}
