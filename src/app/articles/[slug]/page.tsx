import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleReader } from "@/components/articles/ArticleReader";
import { ArticleTocSidebar } from "@/components/articles/ArticleTocSidebar";
import { ExportButtons } from "@/components/articles/ExportButtons";
import { JsonLdViewer } from "@/components/articles/JsonLdViewer";
import { ScoreAuditPanel } from "@/components/articles/ScoreAuditPanel";
import { buildArticleToc } from "@/lib/articles/toc";
import { getArticleBySlug, listArticles } from "@/lib/db/articles";

export const dynamic = "force-dynamic";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return {
      title: "Artikel Tidak Ditemukan",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: article.meta_title,
    description: article.meta_description,
    robots: {
      index: false,
      follow: false,
      nocache: true,
    },
  };
}

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const [article, recentArticles] = await Promise.all([
    getArticleBySlug(slug),
    listArticles({ limit: 6 }),
  ]);

  if (!article) {
    notFound();
  }

  const relatedArticles = recentArticles
    .filter((item) => item.slug !== article.slug)
    .slice(0, 3);

  const tocItems = buildArticleToc(article.sections, {
    hasFaq: article.faq.length > 0,
    hasReferences: article.references_list.length > 0,
    hasAuditPanel: true,
  });

  const safeJsonLdString = JSON.stringify(article.json_ld).replace(
    /</g,
    "\\u003c"
  );

  return (
    <div className="mx-auto max-w-9xl px-4 py-6 sm:px-20 sm:py-10">
      {/* Structured data JSON-LD resmi artikel */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString }}
      />

      <div className="grid gap-7 lg:grid-cols-12 lg:gap-10">
        {/* Sidebar Kiri: Ringkasan Kuning (ikut scroll) + Daftar Isi (Sticky) */}
        <div className="lg:col-span-3">
          <ArticleTocSidebar
            tocItems={tocItems}
            status={article.status}
            triggerType={article.trigger_type}
            wordCount={article.word_count}
            readingTimeMinutes={article.reading_time_minutes}
          />
        </div>

        {/* Kolom Utama: Isi Bacaan Artikel + Panel Penilaian & Ekspor */}
        <div className="min-w-0 space-y-10 sm:space-y-14 lg:col-span-9">
          <ArticleReader
            article={article}
            relatedArticles={relatedArticles}
          />

          {/* Panel Penilaian Kualitas & Unduh Berkas */}
          <div className="border-t-2 border-[#111318] pt-7 sm:pt-8">
            <div className="flex flex-col justify-between gap-4 pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase">
                  Pemeriksaan &amp; Ekspor Artikel
                </p>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#111318] sm:text-2xl">
                  Penilaian Kualitas &amp; Unduh Berkas
                </h2>
                <p className="mt-1 text-xs text-[#525866] sm:text-sm">
                  Rincian skor kualitas otomatis beserta alasan penilaiannya dan
                  berkas siap unggah.
                </p>
              </div>

              <ExportButtons slug={article.slug} />
            </div>

            <div className="space-y-6">
              <ScoreAuditPanel
                seoScore={article.seo_score}
                aeoScore={article.aeo_score}
                geoScore={article.geo_score}
                auditDetails={article.audit_details}
                revisionCount={article.revision_count}
              />

              <JsonLdViewer jsonLd={article.json_ld} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
