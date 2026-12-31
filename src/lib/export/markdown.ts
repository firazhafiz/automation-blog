import {
  CATEGORY_META,
  SATUPERSEN_EDITORIAL,
  type ArticleCategory,
} from "@/lib/config/satupersen";
import type { VerifiedReference } from "@/lib/db/types";
import type { ArticleDraft } from "@/lib/pipeline/types";

function yamlQuote(value: string): string {
  return JSON.stringify(value);
}

export interface BuildMarkdownParams {
  draft: ArticleDraft;
  category: ArticleCategory;
  references: VerifiedReference[];
  jsonLd: Record<string, unknown>;
  publishedAtIso: string;
  updatedAtIso: string;
  status: string;
  seoScore?: number;
  aeoScore?: number;
  geoScore?: number;
  heroImageUrl?: string;
  heroImageCredit?: string;
}

/**
 * Menghasilkan dokumen Markdown siap unduh (.md) lengkap dengan YAML frontmatter
 * metadata SEO/AEO/GEO, isi terstruktur, disclaimer krisis (khusus kesehatan mental),
 * referensi terverifikasi, dan blok JSON-LD.
 */
export function buildExportableMarkdown(params: BuildMarkdownParams): string {
  const {
    draft,
    category,
    references,
    jsonLd,
    publishedAtIso,
    updatedAtIso,
    status,
    seoScore,
    aeoScore,
    geoScore,
    heroImageUrl,
    heroImageCredit,
  } = params;

  const resolvedImgSrc = heroImageUrl || "https://satupersen.net/logo.png";
  const resolvedCaption = heroImageCredit
    ? `${draft.heroImageCaption} (${heroImageCredit})`
    : draft.heroImageCaption;

  const catMeta = CATEGORY_META[category];
  const citedRefs = references.filter((r) =>
    draft.citedReferenceUrls.includes(r.url)
  );
  const refsToRender = citedRefs.length > 0 ? citedRefs : references;

  const frontmatterLines = [
    "---",
    `title: ${yamlQuote(draft.title)}`,
    `meta_title: ${yamlQuote(draft.metaTitle)}`,
    `meta_description: ${yamlQuote(draft.metaDescription)}`,
    `slug: ${yamlQuote(draft.slug)}`,
    `category: ${yamlQuote(category)}`,
    `category_label: ${yamlQuote(catMeta.label)}`,
    `status: ${yamlQuote(status)}`,
    `primary_keyword: ${yamlQuote(draft.primaryKeyword)}`,
    `search_intent: ${yamlQuote(draft.searchIntent)}`,
    "keywords:",
    ...draft.keywords.map((k) => `  - ${yamlQuote(k)}`),
    `author: ${yamlQuote(SATUPERSEN_EDITORIAL.defaultAuthorName)}`,
    `reviewer: ${yamlQuote(SATUPERSEN_EDITORIAL.mandatoryReviewerPlaceholder)}`,
    `published_at: ${yamlQuote(publishedAtIso)}`,
    `updated_at: ${yamlQuote(updatedAtIso)}`,
    `hero_image_alt: ${yamlQuote(draft.heroImageAlt)}`,
    ...(heroImageUrl ? [`hero_image_url: ${yamlQuote(heroImageUrl)}`] : []),
    ...(heroImageCredit ? [`hero_image_credit: ${yamlQuote(heroImageCredit)}`] : []),
    `has_crisis_disclaimer: ${catMeta.requiresCrisisDisclaimer}`,
    ...(seoScore !== undefined ? [`seo_score: ${seoScore}`] : []),
    ...(aeoScore !== undefined ? [`aeo_score: ${aeoScore}`] : []),
    ...(geoScore !== undefined ? [`geo_score: ${geoScore}`] : []),
    `robots: "noindex, nofollow"`,
    "---",
  ];

  const sectionsMd = draft.sections
    .map((sec) => {
      const prefix = sec.level === 3 ? "###" : "##";
      const body = sec.paragraphs.join("\n\n");
      const bullets =
        sec.bullets && sec.bullets.length > 0
          ? `\n\n${sec.bullets.map((b) => `- ${b}`).join("\n")}`
          : "";
      return `${prefix} ${sec.heading}\n\n${body}${bullets}`;
    })
    .join("\n\n");

  const internalLinksMd =
    draft.internalLinks.length > 0
      ? `## Layanan Satu Persen yang Relevan\n\n${draft.internalLinks
          .map((l) => `- [${l.anchorText}](${l.url}) — ${l.serviceName}`)
          .join("\n")}`
      : "";

  const crisisMd = catMeta.requiresCrisisDisclaimer
    ? `> **${SATUPERSEN_EDITORIAL.crisisDisclaimerTitle}**\n>\n> ${SATUPERSEN_EDITORIAL.crisisDisclaimerText}`
    : "";

  const faqMd = `## Pertanyaan yang Sering Ditanyakan (FAQ)\n\n${draft.faq
    .map((item) => `### ${item.question}\n\n${item.answer}`)
    .join("\n\n")}`;

  const refsMd = `## Referensi Terverifikasi\n\n${refsToRender
    .map((ref, idx) => `${idx + 1}. [${ref.title}](${ref.url}) — ${ref.publisher}`)
    .join("\n")}`;

  const jsonLdMd = `## Structured Data (JSON-LD)\n\n\`\`\`json\n${JSON.stringify(jsonLd, null, 2)}\n\`\`\``;

  return [
    frontmatterLines.join("\n"),
    `# ${draft.title}`,
    `![${draft.heroImageAlt}](${resolvedImgSrc})\n*${resolvedCaption}*`,
    `> **Jawaban Singkat**\n>\n> ${draft.directAnswer}`,
    `## Poin Penting (Key Takeaways)\n\n${draft.keyTakeaways.map((k) => `- ${k}`).join("\n")}`,
    sectionsMd,
    internalLinksMd,
    crisisMd,
    faqMd,
    refsMd,
    jsonLdMd,
  ]
    .filter(Boolean)
    .join("\n\n") + "\n";
}
