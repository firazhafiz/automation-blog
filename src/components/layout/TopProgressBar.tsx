"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Indikator progres tipis di paling atas viewport saat pengguna berpindah halaman
 * antar rute internal Next.js App Router.
 */
export function TopProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const showDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trickleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isNavigatingRef = useRef(false);
  const hasShownBarRef = useRef(false);

  const clearTimers = () => {
    if (showDelayTimerRef.current) {
      clearTimeout(showDelayTimerRef.current);
      showDelayTimerRef.current = null;
    }
    if (trickleTimerRef.current) {
      clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  };

  // Selesaikan bar segera ketika pathname atau searchParams selesai berubah
  useEffect(() => {
    if (!isNavigatingRef.current) return;
    isNavigatingRef.current = false;
    clearTimers();

    // Jika halaman selesai instan dari cache (< 80 ms), tidak perlu memunculkan bar
    if (!hasShownBarRef.current) {
      return;
    }
    hasShownBarRef.current = false;

    const rafId = requestAnimationFrame(() => {
      setProgress(100);
    });

    finishTimerRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 220);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [pathname, searchParams]);

  // Deteksi klik pada tautan internal untuk segera memulai indikator loading
  useEffect(() => {
    const startLoading = () => {
      clearTimers();
      isNavigatingRef.current = true;
      hasShownBarRef.current = false;

      // Jeda 80 ms agar navigasi instan dari cache klien tidak berkedip
      showDelayTimerRef.current = setTimeout(() => {
        if (!isNavigatingRef.current) return;
        hasShownBarRef.current = true;
        setVisible(true);
        setProgress(18);

        trickleTimerRef.current = setInterval(() => {
          setProgress((prev) => {
            if (prev >= 86) return prev;
            const step = prev < 50 ? 12 : prev < 75 ? 6 : 2;
            return Math.min(86, prev + step);
          });
        }, 180);
      }, 80);

      // Pengaman jika navigasi dibatalkan atau gagal agar bar tidak menggantung selamanya
      finishTimerRef.current = setTimeout(() => {
        isNavigatingRef.current = false;
        hasShownBarRef.current = false;
        clearTimers();
        setVisible(false);
        setProgress(0);
      }, 12_000);
    };

    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:")) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        // Abaikan klik ke halaman yang sama (termasuk lompat hash di halaman yang sama)
        if (
          nextUrl.pathname === window.location.pathname &&
          nextUrl.search === window.location.search
        ) {
          return;
        }
        startLoading();
      } catch {
        // Abaikan URL tidak valid
      }
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      clearTimers();
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 right-0 left-0 z-[60] h-[3px] bg-transparent"
    >
      <div
        className="h-full bg-[#facc15] shadow-[0_0_8px_rgba(250,204,21,0.7)] transition-[width,opacity] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          opacity: progress === 100 ? 0 : 1,
        }}
      />
    </div>
  );
}
