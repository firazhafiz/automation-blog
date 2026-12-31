"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Play, Quote } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Ringkasan & Artikel", shortLabel: "Artikel" },
  { href: "/queue", label: "Antrean Topik", shortLabel: "Antrean" },
  { href: "/history", label: "Riwayat & Biaya", shortLabel: "Riwayat" },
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
    <header className="sticky top-0 z-40 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-4 pt-3 pb-2 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-full bg-[#111318] px-4 py-3 text-white shadow-md shadow-black/10 sm:px-5">
          {/* Kiri: Brand Satu Blog */}
          <Link
            href="/"
            className="group flex items-center gap-2.5 pl-1 focus:outline-none"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#facc15] text-[#111318] transition-transform duration-150 group-hover:scale-105">
              <Quote className="h-4 w-4 fill-current" />
            </span>
            <span className="text-base font-extrabold tracking-tight text-white">
              Satu Blog
            </span>
            <span className="hidden rounded-full border border-white/20 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#fde047] uppercase sm:inline-block">
              Demo
            </span>
          </Link>

          {/* Tengah: Item non-aktif teks polos tanpa bg; item aktif pill lembut rounded-full */}
          <nav
            aria-label="Navigasi utama"
            className="order-3 flex w-full items-center justify-center gap-1 sm:order-2 sm:w-auto sm:gap-2"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-light transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15] sm:text-[13px] ${
                    active
                      ? "bg-white/90 font-semibold text-ink"
                      : "bg-transparent text-slate-300 hover:text-white"
                  }`}
                >
                  <span className="hidden md:inline">{item.label}</span>
                  <span className="md:hidden">{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>

          {/* Kanan: Tombol CTA kuning rounded-full */}
          <div className="order-2 flex items-center sm:order-3">
            <Link
              href="/#jalankan-sekarang"
              className="btn-pill-yellow px-4 py-2 text-xs sm:px-5 sm:text-[13px]"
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
