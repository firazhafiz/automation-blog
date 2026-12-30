"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, History, ListTodo, Play, Quote } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Ringkasan & Artikel", shortLabel: "Artikel", icon: FileText },
  { href: "/queue", label: "Antrean Topik", shortLabel: "Antrean", icon: ListTodo },
  { href: "/history", label: "Riwayat & Biaya", shortLabel: "Riwayat", icon: History },
] as const;

export function Navbar() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/") {
      return pathname === "/" || pathname.startsWith("/articles/");
    }
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#f7f8fa]/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 pt-3 pb-2 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#111318] px-4 py-2.5 text-white shadow-md shadow-black/10 sm:px-5">
          {/* Kiri: Logo Satu Blog (mengadaptasi top bar hitam Snappy Studio) */}
          <Link
            href="/"
            className="group flex items-center gap-2.5 focus:outline-none"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#facc15] text-[#111318] transition-transform duration-200 group-hover:scale-105">
              <Quote className="h-4 w-4 fill-current" />
            </span>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-tight text-white">
                Satu Blog
              </span>
              <span className="hidden rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#fde047] uppercase sm:inline-block">
                Demo
              </span>
            </div>
          </Link>

          {/* Tengah: White Pill Navigation (Referensi 1 — Snappy Studio) */}
          <nav
            aria-label="Navigasi utama"
            className="order-3 flex w-full items-center justify-center gap-1 rounded-xl bg-white p-1 text-[#111318] sm:order-2 sm:w-auto"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial sm:text-[13px] ${
                    active
                      ? "bg-[#111318] text-white shadow-xs"
                      : "text-[#525866] hover:bg-[#f3f4f6] hover:text-[#111318]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden md:inline">{item.label}</span>
                  <span className="md:hidden">{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>

          {/* Kanan: Tombol Kuning Aksi Utama (Referensi 1) */}
          <div className="order-2 flex items-center gap-2 sm:order-3">
            <Link
              href="/#jalankan-sekarang"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#facc15] px-3.5 py-2 text-xs font-bold text-[#111318] transition-all hover:bg-[#eab308] active:scale-[0.98] sm:px-4 sm:text-[13px]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Jalankan Sekarang</span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
