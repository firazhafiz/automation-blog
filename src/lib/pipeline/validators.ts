import {
  CATEGORY_META,
  FORBIDDEN_CLINICAL_PATTERNS,
  FORBIDDEN_INTERNAL_TAG_PREFIXES,
  isVerifiedSatuPersenServiceUrl,
  SATUPERSEN_EDITORIAL,
  type ArticleCategory,
} from "@/lib/config/satupersen";
import type {
  DeterministicCheckItem,
  VerifiedReference,
} from "@/lib/db/types";
import { computeDraftWordCount } from "@/lib/export/html";
import { validateJsonLdStructure } from "@/lib/export/jsonld";
import type { ArticleDraft } from "./types";

export interface DeterministicAuditOutput {
  checks: DeterministicCheckItem[];
  mandatoryFailed: string[];
  fixInstructions: string[];
  deterministicScores: {
    seo: number;
    aeo: number;
    geo: number;
  };
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function normalizeHeadingForDupCheck(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(satu|persen|iht|in|house|training|yang|dan|di|untuk)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasNearDuplicateHeadings(headings: string[]): {
  hasDup: boolean;
  pair?: [string, string];
} {
  const normalized = headings.map((h) => ({
    raw: h,
    norm: normalizeHeadingForDupCheck(h),
    tokens: new Set(normalizeHeadingForDupCheck(h).split(" ").filter(Boolean)),
  }));

  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      const a = normalized[i];
      const b = normalized[j];
      if (!a.norm || !b.norm) continue;
      if (a.norm === b.norm) {
        return { hasDup: true, pair: [a.raw, b.raw] };
      }
      const intersection = [...a.tokens].filter((t) => b.tokens.has(t)).length;
      const union = new Set([...a.tokens, ...b.tokens]).size;
      if (union > 0 && intersection / union >= 0.8) {
        return { hasDup: true, pair: [a.raw, b.raw] };
      }
    }
  }
  return { hasDup: false };
}

function collectFullArticleText(draft: ArticleDraft): string {
  return [
    draft.title,
    draft.metaDescription,
    draft.directAnswer,
    ...draft.keyTakeaways,
    ...draft.sections.flatMap((s) => [
      s.heading,
      ...s.paragraphs,
      ...(s.bullets ?? []),
    ]),
    ...draft.faq.flatMap((f) => [f.question, f.answer]),
  ].join("\n");
}

function computeAreaScore(
  checks: DeterministicCheckItem[],
  area: "SEO" | "AEO" | "GEO"
): number {
  const relevant = checks.filter((c) => c.area === area);
  if (relevant.length === 0) return 100;
  const passed = relevant.filter((c) => c.passed).length;
  return Math.round((passed / relevant.length) * 100);
}

export interface RunDeterministicValidatorsParams {
  draft: ArticleDraft;
  category: ArticleCategory;
  verifiedSources: VerifiedReference[];
  jsonLd: Record<string, unknown>;
  renderedHtml: string;
}

/**
 * Menjalankan seluruh pemeriksaan kualitas objektif (100% deterministik via kode)
 * sesuai standar PDF tugas dan temuan Audit Langkah 1.
 */
export function runDeterministicValidators(
  params: RunDeterministicValidatorsParams
): DeterministicAuditOutput {
  const { draft, category, verifiedSources, jsonLd, renderedHtml } = params;
  const catMeta = CATEGORY_META[category];
  const fullText = collectFullArticleText(draft);
  const wordCount = computeDraftWordCount(draft);

  const checks: DeterministicCheckItem[] = [];
  const fixInstructions: string[] = [];

  const addCheck = (
    item: DeterministicCheckItem,
    fixHint?: string
  ) => {
    checks.push(item);
    if (!item.passed && fixHint) {
      fixInstructions.push(fixHint);
    }
  };

  // ==================== SEO CHECKS ====================
  const titleSyncOk =
    draft.title.trim() === draft.metaTitle.trim() &&
    draft.title.trim().length >= 35 &&
    draft.title.trim().length <= 65;
  addCheck(
    {
      id: "seo_title_sync",
      area: "SEO",
      label: "Judul H1 & Title SERP sinkron (35–65 karakter)",
      passed: titleSyncOk,
      mandatory: true,
      detail: `Panjang title=${draft.title.trim().length} karakter, sinkron dengan metaTitle=${draft.title.trim() === draft.metaTitle.trim()}.`,
    },
    `Buat title dan metaTitle 100% identik dengan panjang 45–60 karakter (saat ini ${draft.title.trim().length} karakter).`
  );

  const metaDescLen = draft.metaDescription.trim().length;
  const metaDescOk = metaDescLen >= 110 && metaDescLen <= 165;
  addCheck(
    {
      id: "seo_meta_desc",
      area: "SEO",
      label: "Meta description konsisten (110–165 karakter)",
      passed: metaDescOk,
      mandatory: true,
      detail: `Panjang meta description = ${metaDescLen} karakter.`,
    },
    `Sesuaikan panjang metaDescription menjadi 125–155 karakter (saat ini ${metaDescLen} karakter).`
  );

  const slugLen = draft.slug.trim().length;
  const slugOk =
    slugLen >= 5 && slugLen <= 60 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug);
  addCheck(
    {
      id: "seo_slug_short",
      area: "SEO",
      label: "Slug pendek & bersih (≤ 60 karakter, kebab-case)",
      passed: slugOk,
      mandatory: true,
      detail: `Slug: "${draft.slug}" (${slugLen} karakter).`,
    },
    `Perpendek slug menjadi format kebab-case huruf kecil 3–6 kata (maks 55 karakter).`
  );

  const kwLower = draft.primaryKeyword.toLowerCase();
  const kwTokens = kwLower.split(/\s+/).filter((t) => t.length >= 3);
  const seoFrontText = `${draft.title} ${draft.metaDescription} ${draft.directAnswer}`.toLowerCase();
  const kwPresentOk =
    seoFrontText.includes(kwLower) ||
    (kwTokens.length > 0 && kwTokens.every((t) => seoFrontText.includes(t)));
  addCheck(
    {
      id: "seo_primary_keyword",
      area: "SEO",
      label: "Keyword utama muncul di judul/meta/pembuka",
      passed: kwPresentOk,
      mandatory: false,
      detail: `Keyword utama "${draft.primaryKeyword}" ${kwPresentOk ? "terdeteksi" : "belum tampak jelas"} di area awal.`,
    },
    `Masukkan keyword utama "${draft.primaryKeyword}" secara alami di title, metaDescription, dan directAnswer.`
  );

  const validInternalLinks = draft.internalLinks.filter(
    (l) => isVerifiedSatuPersenServiceUrl(l.url) && !l.anchorText.startsWith("http")
  );
  addCheck(
    {
      id: "seo_internal_links",
      area: "SEO",
      label: "Internal link valid ke layanan Satu Persen (anchor deskriptif)",
      passed: validInternalLinks.length >= 1,
      mandatory: true,
      detail: `${validInternalLinks.length} tautan layanan resmi terverifikasi dengan anchor text deskriptif.`,
    },
    "Tambahkan minimal 2 internalLinks yang valid dari katalog layanan resmi Satu Persen dengan anchorText deskriptif (bukan URL mentah)."
  );

  const altTextOk = draft.heroImageAlt.trim().length >= 20;
  addCheck(
    {
      id: "seo_alt_text",
      area: "SEO",
      label: "Alt text gambar deskriptif terisi",
      passed: altTextOk,
      mandatory: true,
      detail: `Panjang heroImageAlt = ${draft.heroImageAlt.trim().length} karakter.`,
    },
    "Isi heroImageAlt dengan deskripsi visual yang jelas dan relevan (40–130 karakter)."
  );

  const leakedTags = draft.keywords.filter((k) =>
    FORBIDDEN_INTERNAL_TAG_PREFIXES.some((p) => k.toLowerCase().startsWith(p))
  );
  addCheck(
    {
      id: "seo_no_internal_tags",
      area: "SEO",
      label: "Bebas kebocoran tag operasional internal (blog-studio-*)",
      passed: leakedTags.length === 0,
      mandatory: true,
      detail:
        leakedTags.length === 0
          ? "Keywords bersih dari tag internal sistem."
          : `Ditemukan tag internal: ${leakedTags.join(", ")}.`,
    },
    "Hapus seluruh tag operasional internal (seperti blog-studio-*) dari daftar keywords."
  );

  const dupHeadings = hasNearDuplicateHeadings(draft.sections.map((s) => s.heading));
  addCheck(
    {
      id: "seo_no_duplicate_headings",
      area: "SEO",
      label: "Hierarki heading rapi tanpa duplikasi H2",
      passed: !dupHeadings.hasDup && draft.sections.length >= 4,
      mandatory: true,
      detail: dupHeadings.hasDup
        ? `Ditemukan heading hampir duplikat: "${dupHeadings.pair?.[0]}" vs "${dupHeadings.pair?.[1]}".`
        : `${draft.sections.length} bagian heading tersusun rapi tanpa duplikasi.`,
    },
    `Hilangkan heading yang mirip/duplikat (${dupHeadings.pair?.join(" vs ") ?? ""}) dan pastikan minimal 5 bagian H2 unik.`
  );

  // ==================== AEO CHECKS ====================
  const directAnswerWords = countWords(draft.directAnswer);
  const directAnswerOk = directAnswerWords >= 40 && directAnswerWords <= 60;
  addCheck(
    {
      id: "aeo_direct_answer_40_60",
      area: "AEO",
      label: "Jawaban langsung di awal tepat 40–60 kata",
      passed: directAnswerOk,
      mandatory: true,
      detail: `Jumlah kata directAnswer = ${directAnswerWords} kata (target 40–60 kata).`,
    },
    `Ubah panjang directAnswer agar TEPAT berada di rentang 45–55 kata (saat ini ${directAnswerWords} kata, batas wajib 40–60 kata).`
  );

  const questionH2Count = draft.sections.filter(
    (s) => s.level === 2 && s.heading.trim().endsWith("?")
  ).length;
  addCheck(
    {
      id: "aeo_question_headings",
      area: "AEO",
      label: "Minimal 2 heading H2 berbentuk pertanyaan (?)",
      passed: questionH2Count >= 2,
      mandatory: true,
      detail: `Terdapat ${questionH2Count} heading H2 berbentuk pertanyaan.`,
    },
    `Ubah minimal 3 heading H2 (level: 2) menjadi kalimat pertanyaan nyata yang diakhiri tanda tanya "?" (saat ini baru ${questionH2Count}).`
  );

  const faqOk = draft.faq.length >= 3;
  addCheck(
    {
      id: "aeo_faq_section",
      area: "AEO",
      label: "Tersedia bagian FAQ (minimal 3 tanya-jawab)",
      passed: faqOk,
      mandatory: true,
      detail: `Jumlah item FAQ = ${draft.faq.length}.`,
    },
    "Sediakan 4–5 pertanyaan dan jawaban ringkas pada bagian faq."
  );

  const jsonLdCheck = validateJsonLdStructure(jsonLd);
  addCheck(
    {
      id: "aeo_jsonld_valid",
      area: "AEO",
      label: "Structured Data JSON-LD (BlogPosting + FAQPage) valid",
      passed: jsonLdCheck.valid,
      mandatory: true,
      detail: jsonLdCheck.valid
        ? "JSON-LD @graph valid (BlogPosting + FAQPage + Organization, abstract utuh)."
        : `Error JSON-LD: ${jsonLdCheck.errors.join("; ")}`,
    },
    `Perbaiki struktur konten agar JSON-LD valid: ${jsonLdCheck.errors.join("; ")}`
  );

  // ==================== GEO CHECKS ====================
  const verifiedUrlSet = new Set(
    verifiedSources.filter((s) => s.httpStatus === 200).map((s) => s.url)
  );
  const validCitedUrls = draft.citedReferenceUrls.filter((u) =>
    verifiedUrlSet.has(u)
  );
  const citationsOk = validCitedUrls.length >= 2;
  addCheck(
    {
      id: "geo_verified_sources",
      area: "GEO",
      label: "Minimal 2 sumber eksternal terverifikasi HTTP 200",
      passed: citationsOk,
      mandatory: true,
      detail: `${validCitedUrls.length} URL sitasi cocok dengan sumber terverifikasi HTTP 200 dari Step 3.`,
    },
    "Pastikan citedReferenceUrls menyalin minimal 2 URL persis dari daftar sumber terverifikasi Step 3 dan dikutip secara eksplisit dalam isi artikel."
  );

  const takeawaysOk = draft.keyTakeaways.length >= 3;
  addCheck(
    {
      id: "geo_key_takeaways",
      area: "GEO",
      label: "Tersedia Key Takeaways ringkas (≥ 3 poin)",
      passed: takeawaysOk,
      mandatory: false,
      detail: `Jumlah poin Key Takeaways = ${draft.keyTakeaways.length}.`,
    },
    "Tambahkan 4 poin Key Takeaways yang padat dan dapat langsung dikutip."
  );

  const depthOk = wordCount >= 700;
  addCheck(
    {
      id: "geo_content_depth",
      area: "GEO",
      label: "Kedalaman konten memadai (≥ 700 kata)",
      passed: depthOk,
      mandatory: true,
      detail: `Total panjang artikel = ${wordCount} kata.`,
    },
    `Perdalam isi paragraf dan contoh konkret agar total artikel minimal 850–1.200 kata (saat ini ${wordCount} kata).`
  );

  const reviewerOk = renderedHtml.includes(
    SATUPERSEN_EDITORIAL.mandatoryReviewerPlaceholder
  );
  addCheck(
    {
      id: "geo_reviewer_placeholder",
      area: "GEO",
      label: "Kolom peninjau sesuai aturan ([menunggu peninjau dari Satu Persen])",
      passed: reviewerOk,
      mandatory: true,
      detail: reviewerOk
        ? `Tercantum persis "${SATUPERSEN_EDITORIAL.mandatoryReviewerPlaceholder}".`
        : "Placeholder peninjau wajib tidak ditemukan pada output HTML.",
    }
  );

  // ==================== STYLE CHECK ====================
  const kamuCount = (fullText.match(/\bkamu\b/gi) ?? []).length;
  const andaCount = (fullText.match(/\banda\b/gi) ?? []).length;
  const toneOk =
    catMeta.pronounRule === "kamu"
      ? kamuCount >= 5 && andaCount === 0
      : andaCount >= 3 || kamuCount === 0;
  addCheck(
    {
      id: "style_pronoun_consistency",
      area: "STYLE",
      label:
        catMeta.pronounRule === "kamu"
          ? 'Gaya bahasa konsisten memakai sapaan "kamu"'
          : 'Gaya bahasa formal profesional untuk B2B ("Anda")',
      passed: toneOk,
      mandatory: catMeta.pronounRule === "kamu",
      detail: `Pemakaian sapaan: "kamu"=${kamuCount}×, "Anda"=${andaCount}×.`,
    },
    catMeta.pronounRule === "kamu"
      ? `Ganti seluruh kata "Anda" (ditemukan ${andaCount}×) menjadi sapaan "kamu" yang santai dan empatik.`
      : `Gunakan gaya bahasa profesional B2B yang konsisten (sapaan "Anda") untuk audiens HR/perusahaan.`
  );

  // ==================== MENTAL HEALTH SAFETY CHECKS ====================
  if (catMeta.requiresCrisisDisclaimer) {
    const has119 =
      /119/.test(renderedHtml) &&
      /healing119/i.test(renderedHtml) &&
      /igd/i.test(renderedHtml);
    addCheck(
      {
        id: "safety_crisis_disclaimer",
        area: "SAFETY",
        label: "Disclaimer krisis (119, tekan 8 / Healing119, IGD) tercantum",
        passed: has119,
        mandatory: true,
        detail: has119
          ? "Disclaimer krisis Healing119 & IGD tertanam langsung di dalam badan artikel."
          : "Disclaimer krisis wajib tidak lengkap pada HTML artikel kesehatan mental.",
      }
    );

    const clinicalViolations = FORBIDDEN_CLINICAL_PATTERNS.filter((rule) =>
      rule.pattern.test(fullText)
    ).map((r) => r.reason);
    addCheck(
      {
        id: "safety_no_diagnosis_or_cure",
        area: "SAFETY",
        label: "Tidak mendiagnosis pembaca atau menjanjikan kesembuhan",
        passed: clinicalViolations.length === 0,
        mandatory: true,
        detail:
          clinicalViolations.length === 0
            ? "Lolos pemeriksaan larangan diagnosis dan janji kesembuhan."
            : `Pelanggaran terdeteksi: ${clinicalViolations.join("; ")}.`,
      },
      `Hapus kalimat yang mendiagnosis pembaca atau menjanjikan kesembuhan: ${clinicalViolations.join("; ")}.`
    );
  }

  const mandatoryFailed = checks
    .filter((c) => c.mandatory && !c.passed)
    .map((c) => `${c.label} (${c.detail})`);

  return {
    checks,
    mandatoryFailed,
    fixInstructions,
    deterministicScores: {
      seo: computeAreaScore(checks, "SEO"),
      aeo: computeAreaScore(checks, "AEO"),
      geo: computeAreaScore(checks, "GEO"),
    },
  };
}
