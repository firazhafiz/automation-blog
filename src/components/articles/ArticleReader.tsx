"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  HeartHandshake,
  ShieldAlert,
  UserCheck,
  UserPen,
} from "lucide-react";
import { resolveArticleHeroImage } from "@/lib/articles/hero-image";
import { buildSectionAnchorId } from "@/lib/articles/toc";
import {
  CATEGORY_META,
  SATUPERSEN_EDITORIAL,
} from "@/lib/config/satupersen";
import type { ArticleRow } from "@/lib/db/types";

interface ArticleReaderProps {
  article: ArticleRow;
  relatedArticles?: ArticleRow[];
}

function formatDateLongWib(iso: string): string {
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

function formatDateShortWib(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function sanitizeDisplayText(text: string): string {
  return text.replace(/\s*\u2014\s*/g, " · ");
}

function formatReviewerLabel(reviewerName: string): string {
  return reviewerName.replace(/^\[menunggu\b/, "[Menunggu");
}

export function ArticleReader({
  article,
  relatedArticles = [],
}: ArticleReaderProps) {
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0]);

  const toggleFaq = (idx: number) => {
    setOpenFaqIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const catMeta = CATEGORY_META[article.category];
  const hero = resolveArticleHeroImage(article);
  const directAnswerWordCount = countWords(article.direct_answer);
  const isHeld = article.status === "ditahan";

  return (
    <article className="min-w-0">
      {/* Peringatan bila artikel berstatus Ditahan */}
      {isHeld && (
        <div className="mb-6 flex items-start gap-3 border-l-4 border-[#b91c1c] bg-[#fef2f2] p-4 text-sm text-[#991b1b]">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">
              Artikel Ini Ditahan untuk Tinjauan Manusia
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#7f1d1d]">
              {article.hold_reason ||
                "Artikel memerlukan peninjauan tambahan oleh tim editorial sebelum dapat diterbitkan."}
            </p>
          </div>
        </div>
      )}

      {/* Header Editorial Terbuka */}
      <header className="border-b border-[#dde1ea] pb-6 sm:pb-7">
        <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center sm:gap-2">
          <span className="text-xs font-extrabold tracking-widest text-[#525866] uppercase">
            {catMeta.label}
          </span>

          <div className="flex flex-col gap-1 text-[11px] text-[#525866] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-1 sm:text-xs">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#111318]" />
              <span>
                Terbit{" "}
                <strong className="font-semibold text-[#111318]">
                  {formatDateLongWib(article.published_at)}
                </strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#111318]" />
              <span>
                Diperbarui{" "}
                <strong className="font-semibold text-[#111318]">
                  {formatDateLongWib(article.updated_at)}
                </strong>
              </span>
            </span>
          </div>
        </div>

        <h1 className="mt-5 text-2xl font-extrabold leading-tight tracking-tight text-[#111318] sm:mt-4 sm:text-4xl sm:leading-[1.18]">
          {article.title}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-[#525866] sm:mt-3 sm:text-base">
          {article.meta_description}
        </p>

        {/* Meta Penulis & Peninjau */}
        <div className="mt-6 grid gap-4 border-t border-[#e8ebf2] pt-5 text-xs text-[#525866] sm:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#111318] text-[#facc15]">
              <UserPen className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]">
                Penulis
              </p>
              <p className="mt-0.5 font-bold text-[#111318]">
                {article.author_name}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#fef9c3] text-[#111318]">
              <UserCheck className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]">
                Peninjau
              </p>
              <p className="mt-0.5 font-bold text-[#111318]">
                {formatReviewerLabel(article.reviewer_name)}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Gambar Sampul Editorial 16:9 Tajam + Keterangan & Alt Text */}
      <figure className="mt-7">
        <div className="aspect-[16/9] w-full overflow-hidden bg-[#e5e7eb]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hero.url}
            alt={hero.alt}
            className="h-full w-full object-cover"
          />
        </div>
        <figcaption className="mt-2.5 flex flex-col justify-between gap-1 border-b border-[#e8ebf2] pb-3 text-xs text-[#525866] sm:flex-row sm:items-baseline">
          <span>{hero.caption || hero.alt}</span>
          <span className="shrink-0 text-[11px] text-[#6b7280]">
            {hero.credit}
          </span>
        </figcaption>
        <p className="mt-2 text-[11px] text-[#6b7280]">
          <strong className="font-semibold text-[#525866]">
            Deskripsi gambar (alt text):
          </strong>{" "}
          {hero.alt}
        </p>
      </figure>

      {/* Kotak Jawaban Singkat 40-60 Kata (Snappy Quote Box) */}
      <section
        id="jawaban-singkat"
        aria-label="Jawaban Singkat"
        className="snappy-quote-box mt-7 scroll-mt-24 p-4 sm:mt-8 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-extrabold tracking-widest text-[#111318] uppercase">
            Jawaban Singkat
          </h2>
          <span className="text-[11px] font-semibold text-[#525866] tabular-nums">
            {directAnswerWordCount} kata
          </span>
        </div>
        <p className="mt-3 text-sm font-medium leading-relaxed text-[#111318] sm:text-base">
          {article.direct_answer}
        </p>
      </section>

      {/* Poin Penting (Key Takeaways) */}
      {article.key_takeaways.length > 0 && (
        <section
          id="poin-penting"
          aria-label="Poin Penting"
          className="snappy-takeaway-card mt-5 scroll-mt-24 p-4 sm:mt-6 sm:p-6"
        >
          <h2 className="text-sm font-extrabold tracking-wide text-[#111318] uppercase">
            Poin Penting yang Perlu Kamu Tahu
          </h2>
          <ul className="mt-4 space-y-3">
            {article.key_takeaways.map((point, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm leading-relaxed text-[#1f2430]">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#111318] text-[11px] font-bold text-[#facc15] tabular-nums">
                  {idx + 1}
                </span>
                <span>{sanitizeDisplayText(point)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Isi Paragraf Artikel Editorial */}
      <div className="editorial-prose mt-10 space-y-9">
        {article.sections.map((section, secIdx) => {
          const anchorId = buildSectionAnchorId(section.heading, secIdx);
          const HeadingTag = section.level === 3 ? "h3" : "h2";

          return (
            <section
              key={anchorId}
              id={anchorId}
              className="scroll-mt-24"
            >
              <HeadingTag
                className={
                  section.level === 3
                    ? "text-lg font-bold leading-snug tracking-tight text-[#111318] sm:text-xl"
                    : "text-xl font-extrabold leading-snug tracking-tight text-[#111318] sm:text-2xl"
                }
              >
                {sanitizeDisplayText(section.heading)}
              </HeadingTag>

              <div className="mt-4 space-y-4">
                {section.paragraphs.map((paragraph, pIdx) => {
                  const useDropcap = secIdx === 0 && pIdx === 0;
                  return (
                    <p
                      key={pIdx}
                      className={useDropcap ? "editorial-dropcap" : undefined}
                    >
                      {sanitizeDisplayText(paragraph)}
                    </p>
                  );
                })}
              </div>

              {section.bullets && section.bullets.length > 0 && (
                <ul className="mt-4 space-y-2.5 pl-1">
                  {section.bullets.map((bullet, bIdx) => (
                    <li
                      key={bIdx}
                      className="flex items-start gap-3 text-[15px] leading-relaxed text-[#1f2430]"
                    >
                      <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#111318]" />
                      <span>{sanitizeDisplayText(bullet)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Banner Gelap CTA Layanan Satu Persen */}
      {article.internal_links.length > 0 && (
        <aside
          aria-label="Layanan Satu Persen yang relevan"
          className="snappy-dark-banner mt-10 p-5 text-white sm:mt-12 sm:p-8"
        >
          <p className="text-[11px] font-bold tracking-widest text-[#facc15] uppercase">
            Langkah Lanjutan Bersama Satu Persen
          </p>
          <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-white sm:text-2xl">
            Butuh pendampingan yang lebih personal dan terarah?
          </h2>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-white/75 sm:text-sm">
            Kamu bisa melanjutkan pembahasan topik ini bersama mentor atau
            psikolog profesional melalui layanan resmi Satu Persen di bawah ini.
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
            {article.internal_links.map((link, idx) => (
              <a
                key={`${link.url}-${idx}`}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className={
                  idx === 0
                    ? "btn-pill-yellow w-full px-5 py-2.5 text-xs sm:w-auto sm:text-sm"
                    : "inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:w-auto sm:text-sm"
                }
              >
                <span>{link.anchorText}</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>
            ))}
          </div>
        </aside>
      )}

      {/* Disclaimer Krisis Kesehatan Mental (Healing119) */}
      {article.has_crisis_disclaimer && (
        <aside
          role="note"
          aria-label="Informasi layanan krisis kesehatan mental"
          className="mt-7 border-l-4 border-[#b91c1c] bg-[#fef2f2] p-4 text-[#7f1d1d] sm:mt-8 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#b91c1c] text-white">
              <HeartHandshake className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#991b1b]">
                {SATUPERSEN_EDITORIAL.crisisDisclaimerTitle}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#7f1d1d]">
                {SATUPERSEN_EDITORIAL.crisisDisclaimerText}
              </p>
            </div>
          </div>
        </aside>
      )}

      {/* Accordion Pertanyaan Umum (FAQ) */}
      {article.faq.length > 0 && (
        <section
          id="faq"
          aria-label="Pertanyaan yang Sering Ditanyakan"
          className="mt-12 scroll-mt-24 border-t-2 border-[#111318] pt-8"
        >
          <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase">
            Tanya Jawab Singkat
          </p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#111318] sm:text-2xl">
            Pertanyaan yang Sering Ditanyakan (FAQ)
          </h2>

          <div className="mt-5 divide-y divide-[#dde1ea] border-y border-[#dde1ea]">
            {article.faq.map((item, idx) => {
              const isOpen = openFaqIndices.includes(idx);
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left focus:outline-none"
                  >
                    <span className="text-sm font-bold leading-snug text-[#111318] sm:text-base">
                      {sanitizeDisplayText(item.question)}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#525866] transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#111318]" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 pr-2 text-sm leading-relaxed text-[#374151] sm:pr-8">
                      {sanitizeDisplayText(item.answer)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Daftar Sumber Rujukan Aktif */}
      {article.references_list.length > 0 && (
        <section
          id="referensi"
          aria-label="Sumber Rujukan"
          className="mt-12 scroll-mt-24 border-t border-[#dde1ea] pt-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase">
                Rujukan Riset & Literatur
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#111318]">
                Sumber Rujukan Terverifikasi
              </h2>
            </div>
            <span className="badge-soft-green inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{article.references_list.length} Tautan Aktif</span>
            </span>
          </div>

          <ol className="mt-5 divide-y divide-[#e8ebf2] border-y border-[#e8ebf2]">
            {article.references_list.map((ref, idx) => (
              <li key={`${ref.url}-${idx}`} className="py-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 text-xs font-extrabold text-[#525866] tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-start gap-1.5 break-words text-sm font-bold text-[#111318] decoration-[#facc15] decoration-2 underline-offset-4 hover:underline"
                    >
                      <span>{sanitizeDisplayText(ref.title)}</span>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#525866] group-hover:text-[#111318]" />
                    </a>
                    <p className="mt-1 text-xs font-medium text-[#525866]">
                      {sanitizeDisplayText(ref.publisher)}
                    </p>
                    {ref.excerpt && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#6b7280]">
                        {sanitizeDisplayText(ref.excerpt)}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Strip Artikel Lainnya (Gaya Editorial Terbuka ala Referensi 2) */}
      {relatedArticles.length > 0 && (
        <section
          aria-label="Artikel lainnya"
          className="mt-14 border-t-2 border-[#111318] pt-8"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase">
                Lanjutkan Membaca
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#111318] sm:text-2xl">
                Artikel Lainnya di Satu Blog
              </h2>
            </div>
            <Link
              href="/"
              className="btn-ghost text-xs text-[#111318] underline underline-offset-4"
            >
              <span>Semua artikel</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedArticles.slice(0, 3).map((rel) => {
              const relHero = resolveArticleHeroImage(rel);
              const relCat = CATEGORY_META[rel.category];
              return (
                <Link
                  key={rel.id}
                  href={`/articles/${rel.slug}`}
                  className="group flex flex-col justify-between focus:outline-none"
                >
                  <div>
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#e5e7eb]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={relHero.url}
                        alt={relHero.alt}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <p className="mt-3 text-[11px] font-bold tracking-wider text-[#525866] uppercase">
                      {relCat.shortLabel}
                    </p>
                    <h3 className="mt-1.5 text-base font-extrabold leading-snug text-[#111318] decoration-[#facc15] decoration-2 underline-offset-4 group-hover:underline">
                      {rel.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#525866]">
                      {rel.direct_answer}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#dde1ea] pt-2.5 text-xs text-[#525866] transition-colors group-hover:border-[#111318]">
                    <span>{formatDateShortWib(rel.published_at)}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#111318]">
                      Baca
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </article>
  );
}
