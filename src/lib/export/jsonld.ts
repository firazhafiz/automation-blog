import {
  CATEGORY_META,
  FORBIDDEN_INTERNAL_TAG_PREFIXES,
  SATUPERSEN_EDITORIAL,
  SATUPERSEN_SITE,
  type ArticleCategory,
} from "@/lib/config/satupersen";
import type { VerifiedReference } from "@/lib/db/types";
import type { ArticleDraft } from "@/lib/pipeline/types";

export interface BuildJsonLdParams {
  draft: ArticleDraft;
  category: ArticleCategory;
  references: VerifiedReference[];
  publishedAtIso: string;
  updatedAtIso: string;
  wordCount: number;
  heroImageUrl?: string;
}

/**
 * Membangun JSON-LD Schema.org (@graph: BlogPosting + FAQPage + Organization)
 * yang memperbaiki seluruh temuan Audit Langkah 1:
 * - headline 100% sinkron dengan <title> & <h1>
 * - abstract memakai directAnswer utuh (tidak terpotong di tengah kalimat)
 * - genre & keywords bersih dari tag operasional internal (blog-studio-*)
 * - mencantumkan reviewedBy ("[menunggu peninjau dari Satu Persen]") & citation URLs
 */
export function buildArticleJsonLd(
  params: BuildJsonLdParams
): Record<string, unknown> {
  const {
    draft,
    category,
    references,
    publishedAtIso,
    updatedAtIso,
    wordCount,
    heroImageUrl,
  } = params;

  const canonicalUrl = `${SATUPERSEN_SITE.blogUrl}/${draft.slug}`;
  const citedUrls = references
    .filter((r) => draft.citedReferenceUrls.includes(r.url))
    .map((r) => r.url);

  const blogPosting: Record<string, unknown> = {
    "@type": "BlogPosting",
    "@id": `${canonicalUrl}#article`,
    headline: draft.title,
    description: draft.metaDescription,
    abstract: draft.directAnswer,
    genre: CATEGORY_META[category].label,
    keywords: draft.keywords,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    inLanguage: "id-ID",
    wordCount,
    datePublished: publishedAtIso,
    dateModified: updatedAtIso,
    accessMode: "textual",
    author: {
      "@type": "Organization",
      name: SATUPERSEN_EDITORIAL.defaultAuthorName,
    },
    reviewedBy: {
      "@type": "Person",
      name: SATUPERSEN_EDITORIAL.mandatoryReviewerPlaceholder,
    },
    publisher: {
      "@id": `${SATUPERSEN_SITE.url}/#organization`,
    },
    ...(heroImageUrl
      ? {
          image: {
            "@type": "ImageObject",
            url: heroImageUrl,
            caption: draft.heroImageCaption || draft.heroImageAlt,
          },
        }
      : {}),
    citation: citedUrls.length > 0 ? citedUrls : references.map((r) => r.url),
  };

  const faqPage: Record<string, unknown> = {
    "@type": "FAQPage",
    "@id": `${canonicalUrl}#faq`,
    mainEntity: draft.faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const organization: Record<string, unknown> = {
    "@type": "Organization",
    "@id": `${SATUPERSEN_SITE.url}/#organization`,
    name: SATUPERSEN_SITE.name,
    url: SATUPERSEN_SITE.url,
    logo: {
      "@type": "ImageObject",
      url: SATUPERSEN_SITE.logoUrl,
    },
    sameAs: [...SATUPERSEN_SITE.sameAs],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [blogPosting, faqPage, organization],
  };
}

export function validateJsonLdStructure(jsonLd: Record<string, unknown>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (jsonLd["@context"] !== "https://schema.org") {
    errors.push("JSON-LD @context harus 'https://schema.org'.");
  }

  const graph = jsonLd["@graph"];
  if (!Array.isArray(graph)) {
    errors.push("JSON-LD harus memiliki array @graph.");
    return { valid: false, errors };
  }

  const nodes = graph as Record<string, unknown>[];
  const blogNode = nodes.find((n) => n["@type"] === "BlogPosting");
  const faqNode = nodes.find((n) => n["@type"] === "FAQPage");

  if (!blogNode) {
    errors.push("Node BlogPosting tidak ditemukan di JSON-LD.");
  } else {
    if (!blogNode.headline || typeof blogNode.headline !== "string") {
      errors.push("BlogPosting.headline kosong.");
    }
    if (!blogNode.abstract || typeof blogNode.abstract !== "string") {
      errors.push("BlogPosting.abstract kosong.");
    } else if (blogNode.abstract.endsWith("...")) {
      errors.push("BlogPosting.abstract terpotong (berakhir '...').");
    }
    if (!blogNode.datePublished || !blogNode.dateModified) {
      errors.push("BlogPosting wajib memiliki datePublished dan dateModified.");
    }
    const keywords = Array.isArray(blogNode.keywords)
      ? (blogNode.keywords as string[])
      : [];
    const leaked = keywords.filter((kw) =>
      FORBIDDEN_INTERNAL_TAG_PREFIXES.some((p) =>
        String(kw).toLowerCase().startsWith(p)
      )
    );
    if (leaked.length > 0) {
      errors.push(`Tag internal bocor di JSON-LD keywords: ${leaked.join(", ")}`);
    }
  }

  if (!faqNode) {
    errors.push("Node FAQPage tidak ditemukan di JSON-LD.");
  } else {
    const mainEntity = faqNode.mainEntity;
    if (!Array.isArray(mainEntity) || mainEntity.length < 3) {
      errors.push("FAQPage.mainEntity minimal berisi 3 pertanyaan valid.");
    }
  }

  return { valid: errors.length === 0, errors };
}
