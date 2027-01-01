import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function HomeDynamicSkeleton() {
  return (
    <div className="space-y-8 sm:space-y-10" aria-busy="true" aria-label="Memuat ringkasan dan daftar artikel">
      {/* 4 Kartu KPI Skeleton */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <div className="snappy-summary-yellow p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div className="h-3 w-28 animate-pulse bg-black/15" />
            <div className="h-8 w-8 animate-pulse rounded-full bg-black/15" />
          </div>
          <div className="mt-5 h-9 w-24 animate-pulse bg-black/15" />
          <div className="mt-5 h-2 w-full animate-pulse bg-black/15" />
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="snappy-card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="h-3 w-28 animate-pulse bg-[#e5e7eb]" />
              <div className="h-8 w-8 animate-pulse rounded-full bg-[#f3f4f6]" />
            </div>
            <div className="mt-5 h-9 w-24 animate-pulse bg-[#e5e7eb]" />
            <div className="mt-5 h-3 w-3/4 animate-pulse bg-[#eceef2]" />
          </div>
        ))}
      </div>

      {/* Daftar Artikel Skeleton */}
      <div>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <div className="h-7 w-48 animate-pulse bg-[#e5e7eb]" />
            <div className="mt-2 h-3.5 w-72 max-w-full animate-pulse bg-[#eceef2]" />
          </div>
          <div className="h-3.5 w-36 animate-pulse bg-[#eceef2]" />
        </div>

        <div className="mt-5 flex items-center justify-between border-y border-[#e2e5ec] py-3">
          <div className="flex items-center gap-2">
            <div className="h-7 w-16 animate-pulse rounded-full bg-[#e5e7eb]" />
            <div className="h-7 w-28 animate-pulse rounded-full bg-[#eceef2]" />
            <div className="hidden h-7 w-28 animate-pulse rounded-full bg-[#eceef2] sm:block" />
          </div>
          <div className="h-7 w-32 animate-pulse rounded-full bg-[#eceef2]" />
        </div>

        <div className="mt-7 grid gap-y-8 sm:gap-x-7 sm:gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[16/10] w-full animate-pulse bg-[#e5e7eb]" />
              <div className="flex items-center justify-between pt-1">
                <div className="h-3 w-24 animate-pulse bg-[#e5e7eb]" />
                <div className="h-5 w-20 animate-pulse rounded-full bg-[#eceef2]" />
              </div>
              <div className="h-5 w-11/12 animate-pulse bg-[#e5e7eb]" />
              <div className="h-5 w-3/4 animate-pulse bg-[#e5e7eb]" />
              <div className="space-y-1.5 pt-1">
                <div className="h-3 w-full animate-pulse bg-[#eceef2]" />
                <div className="h-3 w-5/6 animate-pulse bg-[#eceef2]" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Banner Simulasi Langsung Skeleton */}
      <div className="snappy-dark-banner p-5 sm:p-8">
        <div className="h-3 w-28 animate-pulse bg-white/15" />
        <div className="mt-2 h-7 w-72 max-w-full animate-pulse bg-white/15" />
        <div className="mt-5 grid gap-3 sm:grid-cols-12">
          <div className="h-11 animate-pulse bg-white/10 sm:col-span-8 lg:col-span-9" />
          <div className="h-11 animate-pulse rounded-full bg-[#facc15]/60 sm:col-span-4 lg:col-span-3" />
        </div>
      </div>
    </div>
  );
}

export function ArticleDetailSkeleton() {
  return (
    <div
      className="mx-auto max-w-9xl px-4 py-6 sm:px-20 sm:py-10"
      aria-busy="true"
      aria-label="Memuat artikel"
    >
      <div className="grid gap-7 lg:grid-cols-12 lg:gap-10">
        {/* Sidebar Kiri */}
        <div className="space-y-6 lg:col-span-3">
          <Link
            href="/"
            className="btn-ghost -ml-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#525866] hover:text-[#111318]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Daftar Artikel</span>
          </Link>
          <div className="snappy-summary-yellow space-y-4 p-4 sm:p-5">
            <div className="h-3 w-28 animate-pulse bg-black/15" />
            <div className="flex gap-2">
              <div className="h-5 w-24 animate-pulse rounded-full bg-black/15" />
              <div className="h-5 w-28 animate-pulse rounded-full bg-black/15" />
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-black/15 pt-3.5">
              <div className="h-10 animate-pulse bg-black/15" />
              <div className="h-10 animate-pulse bg-black/15" />
            </div>
          </div>
          <div className="hidden space-y-2.5 border-t border-[#dde1ea] pt-5 lg:block">
            <div className="h-3.5 w-24 animate-pulse bg-[#e5e7eb]" />
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-4 w-5/6 animate-pulse bg-[#eceef2]" />
            ))}
          </div>
        </div>

        {/* Kolom Utama Artikel */}
        <div className="space-y-7 lg:col-span-9">
          <div className="space-y-3 border-b border-[#dde1ea] pb-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row">
              <div className="h-3.5 w-36 animate-pulse bg-[#e5e7eb]" />
              <div className="h-3.5 w-56 animate-pulse bg-[#eceef2]" />
            </div>
            <div className="h-9 w-11/12 animate-pulse bg-[#e5e7eb]" />
            <div className="h-9 w-2/3 animate-pulse bg-[#e5e7eb]" />
            <div className="h-4 w-full animate-pulse bg-[#eceef2]" />
            <div className="grid gap-4 border-t border-[#e8ebf2] pt-5 sm:grid-cols-2">
              <div className="h-10 w-56 animate-pulse bg-[#eceef2]" />
              <div className="h-10 w-56 animate-pulse bg-[#eceef2]" />
            </div>
          </div>

          <div className="aspect-[16/9] w-full animate-pulse bg-[#e5e7eb]" />

          <div className="snappy-quote-box space-y-2.5 p-5 sm:p-6">
            <div className="h-3 w-32 animate-pulse bg-[#d6dae4]" />
            <div className="h-4 w-full animate-pulse bg-[#e5e7eb]" />
            <div className="h-4 w-11/12 animate-pulse bg-[#e5e7eb]" />
            <div className="h-4 w-3/4 animate-pulse bg-[#e5e7eb]" />
          </div>

          <div className="space-y-3">
            <div className="h-6 w-2/3 animate-pulse bg-[#e5e7eb]" />
            <div className="h-4 w-full animate-pulse bg-[#eceef2]" />
            <div className="h-4 w-full animate-pulse bg-[#eceef2]" />
            <div className="h-4 w-5/6 animate-pulse bg-[#eceef2]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function QueueDynamicSkeleton() {
  return (
    <div className="space-y-8 sm:space-y-10" aria-busy="true" aria-label="Memuat antrean topik">
      <div className="grid gap-3.5 sm:gap-4 md:grid-cols-3">
        <div className="snappy-summary-yellow p-4 sm:p-5">
          <div className="h-3 w-36 animate-pulse bg-black/15" />
          <div className="mt-5 h-9 w-24 animate-pulse bg-black/15" />
          <div className="mt-4 h-3 w-5/6 animate-pulse bg-black/15" />
        </div>
        {[1, 2].map((i) => (
          <div key={i} className="snappy-card p-4 sm:p-5">
            <div className="h-3 w-36 animate-pulse bg-[#e5e7eb]" />
            <div className="mt-5 h-9 w-24 animate-pulse bg-[#e5e7eb]" />
            <div className="mt-4 h-3 w-5/6 animate-pulse bg-[#eceef2]" />
          </div>
        ))}
      </div>

      <div className="h-12 w-full animate-pulse border-y border-[#e2e5ec] bg-[#eceef2]/50" />

      <div className="divide-y divide-[#dde1ea] border-b border-[#dde1ea]">
        {[1, 2, 3].map((i) => (
          <div key={i} className="grid gap-4 py-6 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-3">
              <div className="h-3.5 w-28 animate-pulse bg-[#e5e7eb]" />
              <div className="h-4 w-36 animate-pulse bg-[#eceef2]" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-[#eceef2]" />
            </div>
            <div className="space-y-3 lg:col-span-9">
              <div className="h-6 w-3/4 animate-pulse bg-[#e5e7eb]" />
              <div className="h-16 w-full animate-pulse border-l-4 border-[#facc15] bg-[#f5f6f8]" />
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="h-10 animate-pulse bg-[#eceef2]" />
                <div className="h-10 animate-pulse bg-[#eceef2]" />
                <div className="h-10 animate-pulse bg-[#eceef2]" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HistoryDynamicSkeleton() {
  return (
    <div className="space-y-8 sm:space-y-10" aria-busy="true" aria-label="Memuat riwayat proses">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <div className="snappy-summary-yellow p-4 sm:p-5">
          <div className="h-3 w-28 animate-pulse bg-black/15" />
          <div className="mt-5 h-9 w-24 animate-pulse bg-black/15" />
          <div className="mt-4 h-3 w-3/4 animate-pulse bg-black/15" />
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="snappy-card p-4 sm:p-5">
            <div className="h-3 w-32 animate-pulse bg-[#e5e7eb]" />
            <div className="mt-5 h-9 w-24 animate-pulse bg-[#e5e7eb]" />
            <div className="mt-4 h-3 w-4/5 animate-pulse bg-[#eceef2]" />
          </div>
        ))}
      </div>

      <div className="h-12 w-full animate-pulse border-y border-[#e2e5ec] bg-[#eceef2]/50" />

      <div className="divide-y divide-[#dde1ea] border-b border-[#dde1ea]">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div className="h-4 w-36 animate-pulse bg-[#e5e7eb]" />
            <div className="h-5 w-28 animate-pulse rounded-full bg-[#eceef2]" />
            <div className="h-4 w-64 max-w-full animate-pulse bg-[#e5e7eb]" />
            <div className="h-5 w-16 animate-pulse rounded-full bg-[#eceef2]" />
            <div className="h-4 w-16 animate-pulse bg-[#eceef2]" />
          </div>
        ))}
      </div>
    </div>
  );
}
