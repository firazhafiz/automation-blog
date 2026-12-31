"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, Play, Quote, X } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Ringkasan & Artikel", shortLabel: "Artikel" },
  { href: "/queue", label: "Antrean Topik", shortLabel: "Antrean" },
  { href: "/history", label: "Riwayat & Biaya", shortLabel: "Riwayat" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isActive = (href: string) => {
    if (href === "/") {
      return pathname === "/" || pathname.startsWith("/articles/");
    }
    return pathname.startsWith(href);
  };

  const openMobileMenu = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setDrawerMounted(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setDrawerVisible(true);
      });
    });
  }, []);

  const closeMobileMenu = useCallback(() => {
    setDrawerVisible(false);
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      setDrawerMounted(false);
      closeTimerRef.current = null;
    }, 280);
  }, []);

  useEffect(() => {
    if (!drawerMounted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileMenu();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerMounted, closeMobileMenu]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#f7f8fa]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 pt-3 pb-2 sm:px-6">
          <div className="flex items-center justify-between gap-3 rounded-full bg-[#111318] px-4 py-2.5 text-white shadow-md shadow-black/10 sm:px-5 sm:py-3">
            {/* Kiri: Brand Satu Blog */}
            <Link
              href="/"
              onClick={closeMobileMenu}
              className="group flex items-center gap-2.5 pl-1 focus:outline-none"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#facc15] text-[#111318] transition-transform duration-150 group-hover:scale-105">
                <Quote className="h-4 w-4 fill-current" />
              </span>
              <span className="text-base font-extrabold tracking-tight text-white">
                Satu Blog
              </span>
              <span className="rounded-full border border-white/20 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#fde047] uppercase">
                Demo
              </span>
            </Link>

            {/* Tengah (Desktop sm+): 100% identik */}
            <nav
              aria-label="Navigasi utama"
              className="hidden items-center justify-center gap-1 sm:flex sm:gap-2"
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

            {/* Kanan (Desktop sm+): Tombol CTA kuning rounded-full */}
            <div className="hidden items-center sm:flex">
              <Link
                href="/#jalankan-sekarang"
                className="btn-pill-yellow px-4 py-2 text-xs sm:px-5 sm:text-[13px]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Jalankan Sekarang</span>
              </Link>
            </div>

            {/* Kanan (Khusus HP < sm): Tombol buka drawer navigasi */}
            <button
              type="button"
              onClick={openMobileMenu}
              aria-expanded={drawerVisible}
              aria-label="Buka menu navigasi"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15] sm:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Mobile Drawer (Khusus HP < sm) */}
      {drawerMounted && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi mobile"
          onClick={closeMobileMenu}
          className={`fixed inset-0 z-50 flex justify-end transition-colors duration-300 ease-out sm:hidden ${
            drawerVisible ? "bg-black/55" : "pointer-events-none bg-black/0"
          }`}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className={`flex h-full w-[82%] max-w-xs flex-col justify-between border-l border-white/10 bg-[#111318] p-6 text-white shadow-2xl transition-transform duration-300 ease-out ${
              drawerVisible ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <div>
              {/* Header drawer */}
              <div className="flex items-center justify-between border-b border-white/10 pb-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#facc15] text-[#111318]">
                    <Quote className="h-4 w-4 fill-current" />
                  </span>
                  <span className="text-base font-extrabold tracking-tight text-white">
                    Satu Blog
                  </span>
                </div>

                <button
                  type="button"
                  onClick={closeMobileMenu}
                  aria-label="Tutup menu navigasi"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Daftar menu */}
              <nav aria-label="Navigasi mobile" className="mt-6 space-y-1.5">
                <p className="mb-3 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                  Menu Utama
                </p>
                {NAV_ITEMS.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMobileMenu}
                      className={`flex items-center justify-between border-l-2 px-3.5 py-3 text-sm transition-colors ${
                        active
                          ? "border-[#facc15] bg-white/10 font-bold text-white"
                          : "border-transparent text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span>{item.label}</span>
                      <ArrowRight
                        className={`h-3.5 w-3.5 ${
                          active ? "text-[#facc15]" : "text-slate-500"
                        }`}
                      />
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Footer CTA drawer */}
            <div className="border-t border-white/10 pt-5">
              <Link
                href="/#jalankan-sekarang"
                onClick={closeMobileMenu}
                className="btn-pill-yellow w-full px-5 py-3 text-sm"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Jalankan Sekarang</span>
              </Link>
              <p className="mt-3 text-center text-[11px] text-slate-400">
                Pratinjau Demo · Tidak diterbitkan ke satupersen.net
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
