import { NextResponse } from "next/server";
import { getArticleBySlug } from "@/lib/db/articles";

export const dynamic = "force-dynamic";

function sanitizeFilename(slug: string): string {
  return slug.replace(/[^a-z0-9-_]/gi, "-").replace(/-+/g, "-").slice(0, 80) || "artikel";
}

/**
 * GET /api/articles/[slug]/export?format=html|markdown
 * Mengunduh artikel lengkap beserta metadata SEO/AEO/GEO dan JSON-LD.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const url = new URL(req.url);
    const rawFormat = (url.searchParams.get("format") ?? "html").toLowerCase();

    if (!["html", "markdown", "md"].includes(rawFormat)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Format ekspor tidak valid. Gunakan ?format=html atau ?format=markdown.",
        },
        { status: 400 }
      );
    }

    const article = await getArticleBySlug(slug);
    if (!article) {
      return NextResponse.json(
        { ok: false, error: `Artikel dengan slug "${slug}" tidak ditemukan.` },
        { status: 404 }
      );
    }

    const safeName = sanitizeFilename(article.slug);

    if (rawFormat === "markdown" || rawFormat === "md") {
      return new NextResponse(article.content_markdown, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeName}.md"`,
          "X-Robots-Tag": "noindex, nofollow",
          "Cache-Control": "no-store",
        },
      });
    }

    return new NextResponse(article.content_html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeName}.html"`,
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengekspor artikel.",
      },
      { status: 500 }
    );
  }
}
