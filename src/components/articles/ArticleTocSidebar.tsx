"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  List,
} from "lucide-react";
import type { TocItem } from "@/lib/articles/toc";
import type { ArticleStatus, TriggerType } from "@/lib/db/types";

interface ArticleTocSidebarProps {
  tocItems: TocItem[];
  status: ArticleStatus;
  triggerType: TriggerType;
  wordCount: number;
  readingTimeMinutes: number;
}

export function ArticleTocSidebar({
  tocItems,
  status,
  triggerType,
  wordCount,
  readingTimeMinutes,
}: ArticleTocSidebarProps) {
  const [activeId, setActiveId] = useState<string>(tocItems[0]?.id ?? "");
  const [desktopTocOpen, setDesktopTocOpen] = useState(true);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    if (tocItems.length === 0) return;

    const elements = tocItems
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          );
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-100px 0px -65% 0px",
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [tocItems]);

  const isReady = status === "siap_ditinjau";
  const isScheduled = triggerType === "scheduled";

  return (
    <aside
      aria-label="Navigasi dan ringkasan artikel"
      className="space-y-6 lg:h-full"
    >
      {/* Tautan kembali tanpa background */}
      <Link
        href="/"
        className="btn-ghost text-xs text-[#525866] hover:text-[#111318]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Kembali ke Daftar Artikel</span>
      </Link>

      {/* Kartu Ringkasan Kuning Tajam (rounded-none) */}
      <div className="snappy-summary-yellow p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold tracking-wider uppercase opacity-80">
            Ringkasan Artikel
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#111318] text-[#facc15]">
            <BookOpen className="h-3.5 w-3.5" />
          </span>
        </div>

        {/* Badge status & sumber pemicu (rounded-full) */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <span
            className={`px-2.5 py-0.5 text-[11px] font-bold ${
              isReady ? "badge-soft-green" : "badge-soft-coral"
            }`}
          >
            {isReady ? "Siap Ditinjau" : "Ditahan"}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              isScheduled
                ? "bg-[#111318] text-[#facc15]"
                : "bg-black/10 text-[#111318]"
            }`}
          >
            <Calendar className="h-3 w-3" />
            {isScheduled ? "Jadwal Otomatis" : "Manual"}
          </span>
        </div>

        {/* Metrik jumlah kata & waktu baca */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-black/15 pt-3.5">
          <div>
            <p className="flex items-center gap-1 text-[11px] font-semibold opacity-75">
              <FileText className="h-3 w-3" />
              <span>Panjang</span>
            </p>
            <p className="mt-0.5 text-base font-extrabold tabular-nums">
              {wordCount.toLocaleString("id-ID")} kata
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-[11px] font-semibold opacity-75">
              <Clock className="h-3 w-3" />
              <span>Waktu Baca</span>
            </p>
            <p className="mt-0.5 text-base font-extrabold tabular-nums">
              {readingTimeMinutes} menit
            </p>
          </div>
        </div>
      </div>

      {/* Daftar Isi Lompat Bagian (default tertutup di HP, terbuka & sticky di desktop) */}
      <div className="border-t border-[#dde1ea] pt-4 lg:sticky lg:top-24 lg:pt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#111318] uppercase">
            <List className="h-4 w-4" />
            <span>Daftar Isi</span>
          </p>

          {/* Toggle khusus HP (< lg): default tertutup */}
          <button
            type="button"
            onClick={() => setMobileTocOpen((prev) => !prev)}
            className="btn-ghost cursor-pointer text-xs text-[#525866] hover:text-[#111318] lg:hidden"
            aria-expanded={mobileTocOpen}
          >
            <span>{mobileTocOpen ? "Tutup" : "Buka"}</span>
            {mobileTocOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Toggle khusus Desktop (lg+): default terbuka */}
          <button
            type="button"
            onClick={() => setDesktopTocOpen((prev) => !prev)}
            className="btn-ghost hidden cursor-pointer text-xs text-[#525866] hover:text-[#111318] lg:inline-flex"
            aria-expanded={desktopTocOpen}
          >
            <span>{desktopTocOpen ? "Tutup" : "Buka"}</span>
            {desktopTocOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Daftar Isi Mobile (< lg) */}
        {mobileTocOpen && (
          <nav
            aria-label="Daftar isi artikel mobile"
            className="mt-3 border-l border-[#d6dae4] pr-1 lg:hidden"
          >
            <ul className="space-y-1">
              {tocItems.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={() => {
                        setActiveId(item.id);
                        setMobileTocOpen(false);
                      }}
                      className={`-ml-px block border-l-2 py-2 pl-3.5 text-sm leading-snug transition-colors focus:outline-none ${
                        isActive
                          ? "border-[#111318] font-bold text-[#111318]"
                          : "border-transparent text-[#525866] hover:border-[#9ca3af] hover:text-[#111318]"
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        {/* Daftar Isi Desktop (lg+) */}
        {desktopTocOpen && (
          <nav
            aria-label="Daftar isi artikel"
            className="mt-3.5 hidden max-h-[calc(100vh-10rem)] overflow-y-auto border-l border-[#d6dae4] pr-1 lg:block"
          >
            <ul className="space-y-1">
              {tocItems.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={() => setActiveId(item.id)}
                      className={`-ml-px block border-l-2 py-2 pl-4 text-sm leading-snug transition-colors focus:outline-none ${
                        isActive
                          ? "border-[#111318] font-bold text-[#111318]"
                          : "border-transparent text-[#525866] hover:border-[#9ca3af] hover:text-[#111318]"
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </aside>
  );
}
