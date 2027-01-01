import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { AuditComparison } from "@/components/dashboard/AuditComparison";
import { HomeDynamicSkeleton } from "@/components/skeletons/PageSkeletons";

export default function HomeLoading() {
  return (
    <div className="mx-auto max-w-9xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-20 sm:py-10">
      <section className="flex flex-col justify-between gap-4 border-b border-[#e2e5ec] pb-6 sm:pb-7 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase sm:text-xs">
            Ruang Editorial Harian Satu Persen
          </p>
          <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-[#111318] sm:text-4xl">
            Artikel blog siap ditinjau,{" "}
            <span className="yellow-marker">otomatis setiap hari.</span>
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#525866] sm:mt-3 sm:text-base">
            Setiap hari pukul 09.00 WIB sistem memilih topik relevan, memeriksa
            sumber rujukan aktif, menulis artikel lengkap, lalu menilainya
            sebelum siap ditinjau tim Satu Persen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[#525866]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#111318]" />
            Jadwal harian: 09.00 WIB
          </span>
          <Link
            href="/queue"
            className="btn-ghost text-xs text-[#111318] underline underline-offset-4"
          >
            <span>Lihat antrean topik</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      <HomeDynamicSkeleton />
      <AuditComparison />
    </div>
  );
}
