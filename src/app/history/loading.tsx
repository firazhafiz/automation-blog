import { HistoryDynamicSkeleton } from "@/components/skeletons/PageSkeletons";

export default function HistoryLoading() {
  return (
    <div className="mx-auto max-w-9xl px-4 py-6 sm:px-20 sm:py-10">
      <div className="space-y-8 sm:space-y-10">
        <section className="flex flex-col justify-between gap-4 border-b border-[#e2e5ec] pb-6 sm:pb-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase sm:text-xs">
              Transparansi Operasional &amp; Biaya
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-[#111318] sm:text-4xl">
              Riwayat Proses &amp;{" "}
              <span className="yellow-marker">Perkiraan Biaya</span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#525866] sm:mt-3 sm:text-base">
              Catatan lengkap seluruh proses penulisan otomatis harian maupun
              uji manual, lengkap dengan durasi, perkiraan biaya per artikel,
              dan ringkasan kendala jika ada.
            </p>
          </div>
          <div className="h-4 w-32 animate-pulse bg-[#eceef2]" />
        </section>

        <HistoryDynamicSkeleton />
      </div>
    </div>
  );
}
