import {
  CATEGORY_META,
  SATUPERSEN_EDITORIAL,
  type ArticleCategory,
} from "@/lib/config/satupersen";
import type { VerifiedReference } from "@/lib/db/types";
import type { ArticleDraft } from "@/lib/pipeline/types";

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function computeDraftWordCount(draft: ArticleDraft): number {
  const parts: string[] = [
    draft.title,
    draft.directAnswer,
    ...draft.keyTakeaways,
    ...draft.sections.flatMap((s) => [
      s.heading,
      ...s.paragraphs,
      ...(s.bullets ?? []),
    ]),
    ...draft.faq.flatMap((f) => [f.question, f.answer]),
  ];
  return parts
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function computeReadingTimeMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 200));
}

function formatIndonesianDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export interface RenderHtmlParams {
  draft: ArticleDraft;
  category: ArticleCategory;
  references: VerifiedReference[];
  jsonLd: Record<string, unknown>;
  publishedAtIso: string;
  updatedAtIso: string;
  status?: string;
  heroImageUrl?: string;
  heroImageCredit?: string;
}

/**
 * Menghasilkan potongan HTML artikel terstruktur (<article>...) yang bersih.
 */
export function renderArticleBodyHtml(params: RenderHtmlParams): string {
  const {
    draft,
    category,
    references,
    publishedAtIso,
    updatedAtIso,
    heroImageUrl,
    heroImageCredit,
  } = params;
  const catMeta = CATEGORY_META[category];
  const needsCrisis = catMeta.requiresCrisisDisclaimer;
  const resolvedImgSrc = heroImageUrl || "https://satupersen.net/logo.png";
  const resolvedCaption = heroImageCredit
    ? `${draft.heroImageCaption} (${heroImageCredit})`
    : draft.heroImageCaption;

  const citedRefs = references.filter((r) =>
    draft.citedReferenceUrls.includes(r.url)
  );
  const refsToRender = citedRefs.length > 0 ? citedRefs : references;

  const sectionsHtml = draft.sections
    .map((section) => {
      const tag = section.level === 3 ? "h3" : "h2";
      const paragraphsHtml = section.paragraphs
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("\n      ");
      const bulletsHtml =
        section.bullets && section.bullets.length > 0
          ? `\n      <ul>\n        ${section.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("\n        ")}\n      </ul>`
          : "";
      return `    <section>\n      <${tag}>${escapeHtml(section.heading)}</${tag}>\n      ${paragraphsHtml}${bulletsHtml}\n    </section>`;
    })
    .join("\n");

  const internalLinksHtml =
    draft.internalLinks.length > 0
      ? `    <aside class="sp-cta">\n      <h2>Layanan Satu Persen yang Relevan</h2>\n      <ul>\n        ${draft.internalLinks
          .map(
            (link) =>
              `<li><a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.anchorText)}</a> (${escapeHtml(link.serviceName)})</li>`
          )
          .join("\n        ")}\n      </ul>\n    </aside>`
      : "";

  const crisisHtml = needsCrisis
    ? `    <aside class="sp-crisis" role="note">\n      <h3>${escapeHtml(SATUPERSEN_EDITORIAL.crisisDisclaimerTitle)}</h3>\n      <p>${escapeHtml(SATUPERSEN_EDITORIAL.crisisDisclaimerText)}</p>\n    </aside>`
    : "";

  const faqHtml = `    <section class="sp-faq">\n      <h2>Pertanyaan yang Sering Ditanyakan (FAQ)</h2>\n      ${draft.faq
    .map(
      (item) =>
        `<div class="sp-faq-item">\n        <h3>${escapeHtml(item.question)}</h3>\n        <p>${escapeHtml(item.answer)}</p>\n      </div>`
    )
    .join("\n      ")}\n    </section>`;

  const refsHtml = `    <section class="sp-references">\n      <h2>Referensi Terverifikasi</h2>\n      <ol>\n        ${refsToRender
    .map(
      (ref) =>
        `<li><a href="${escapeHtml(ref.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(ref.title)}</a> — ${escapeHtml(ref.publisher)}</li>`
    )
    .join("\n        ")}\n      </ol>\n    </section>`;

  return `<article data-category="${escapeHtml(category)}">
    <header>
      <p class="sp-category">${escapeHtml(catMeta.label)} • Demo Automasi Satu Persen</p>
      <h1>${escapeHtml(draft.title)}</h1>
      <p class="sp-meta">
        Ditulis oleh <strong>${escapeHtml(SATUPERSEN_EDITORIAL.defaultAuthorName)}</strong> •
        Peninjau: <strong>${escapeHtml(SATUPERSEN_EDITORIAL.mandatoryReviewerPlaceholder)}</strong> •
        Terbit: <time datetime="${escapeHtml(publishedAtIso)}">${escapeHtml(formatIndonesianDate(publishedAtIso))}</time> •
        Diperbarui: <time datetime="${escapeHtml(updatedAtIso)}">${escapeHtml(formatIndonesianDate(updatedAtIso))}</time>
      </p>
      <figure class="sp-hero">
        <img src="${escapeHtml(resolvedImgSrc)}" alt="${escapeHtml(draft.heroImageAlt)}" />
        <figcaption>${escapeHtml(resolvedCaption)}</figcaption>
      </figure>
    </header>

    <section class="sp-direct-answer" aria-label="Jawaban Singkat">
      <h2>Jawaban Singkat</h2>
      <p>${escapeHtml(draft.directAnswer)}</p>
    </section>

    <section class="sp-takeaways">
      <h2>Poin Penting (Key Takeaways)</h2>
      <ul>
        ${draft.keyTakeaways.map((k) => `<li>${escapeHtml(k)}</li>`).join("\n        ")}
      </ul>
    </section>

${sectionsHtml}

${internalLinksHtml}

${crisisHtml}

${faqHtml}

${refsHtml}
  </article>`;
}

/**
 * Menghasilkan dokumen HTML mandiri siap unduh (.html), lengkap dengan
 * <meta> SEO, <meta name="robots" content="noindex, nofollow">, dan JSON-LD.
 */
export function buildExportableHtmlDocument(params: RenderHtmlParams): string {
  const { draft, jsonLd } = params;
  const bodyArticle = renderArticleBodyHtml(params);
  const safeJsonLd = JSON.stringify(jsonLd, null, 2).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(draft.metaTitle)}</title>
  <meta name="description" content="${escapeHtml(draft.metaDescription)}" />
  <meta name="keywords" content="${escapeHtml(draft.keywords.join(", "))}" />
  <meta name="robots" content="noindex, nofollow" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(draft.title)}" />
  <meta property="og:description" content="${escapeHtml(draft.metaDescription)}" />
  <script type="application/ld+json">
${safeJsonLd}
  </script>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.7; color: #0f172a; background: #f8fafc; margin: 0; padding: 24px; }
    article { max-width: 780px; margin: 0 auto; background: #fff; padding: 36px; border-radius: 16px; box-shadow: 0 1px 3px rgba(15,23,42,0.08); }
    h1 { font-size: 2rem; line-height: 1.25; margin: 8px 0 12px; }
    h2 { font-size: 1.35rem; margin-top: 28px; color: #0f172a; }
    h3 { font-size: 1.1rem; margin-top: 20px; color: #1e293b; }
    .sp-category { font-size: 0.85rem; font-weight: 600; color: #0369a1; text-transform: uppercase; letter-spacing: 0.04em; }
    .sp-meta { font-size: 0.875rem; color: #475569; }
    .sp-hero { margin: 20px 0; padding: 0; background: #f1f5f9; overflow: hidden; }
    .sp-hero img { width: 100%; max-height: 420px; object-fit: cover; display: block; }
    .sp-hero figcaption { font-size: 0.85rem; color: #475569; padding: 10px 14px; text-align: left; }
    .sp-direct-answer { background: #f0f9ff; border-left: 4px solid #0284c7; padding: 16px 20px; border-radius: 8px; margin: 20px 0; }
    .sp-takeaways { background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px 20px; border-radius: 10px; margin: 20px 0; }
    .sp-cta { background: #ecfeff; border: 1px solid #a5f3fc; padding: 16px 20px; border-radius: 10px; margin: 24px 0; }
    .sp-crisis { background: #fef2f2; border-left: 4px solid #dc2626; padding: 16px 20px; border-radius: 8px; margin: 24px 0; color: #7f1d1d; }
    a { color: #0369a1; }
  </style>
</head>
<body>
${bodyArticle}
</body>
</html>
`;
}
