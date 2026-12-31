import Link from "next/link";
import { Quote } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-14 border-t border-white/10 bg-[#111318] text-slate-300 sm:mt-20">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid gap-8 md:grid-cols-12 md:gap-10">
          {/* Kiri: Brand Satu Blog */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#facc15] text-[#111318]">
                <Quote className="h-4 w-4 fill-current" />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-white">
                Satu Blog
              </span>
              <span className="rounded-full border border-white/20 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#fde047] uppercase">
                Demo
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              Ruang pratinjau penulisan artikel harian otomatis untuk Satu
              Persen menyiapkan draf bacaan seputar kesehatan mental,
              pengembangan diri, dan perusahaan yang rapi, akurat, dan siap
              ditinjau tim.
            </p>
          </div>

          {/* Tengah: Menu Utama */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Menu Utama
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400 sm:space-y-2.5">
              <li>
                <Link
                  href="/"
                  className="inline-block py-0.5 transition-colors hover:text-[#facc15] sm:py-0"
                >
                  Ringkasan &amp; Artikel
                </Link>
              </li>
              <li>
                <Link
                  href="/queue"
                  className="inline-block py-0.5 transition-colors hover:text-[#facc15] sm:py-0"
                >
                  Antrean Topik
                </Link>
              </li>
              <li>
                <Link
                  href="/history"
                  className="inline-block py-0.5 transition-colors hover:text-[#facc15] sm:py-0"
                >
                  Riwayat &amp; Biaya
                </Link>
              </li>
            </ul>
          </div>

          {/* Kanan: Catatan Pratinjau & Layanan Krisis */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Catatan Pratinjau
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Seluruh artikel hanya tampil di halaman demo ini, tidak
              diterbitkan ke{" "}
              <span className="text-slate-200">satupersen.net</span>, dan
              menunggu peninjauan tim Satu Persen.
            </p>
            <p className="mt-4 border-l-2 border-[#facc15] pl-3.5 text-xs leading-relaxed text-slate-300">
              Dalam kondisi krisis psikologis, hubungi{" "}
              <strong className="font-semibold text-white">
                119 tekan 8 (Healing119)
              </strong>{" "}
              atau IGD rumah sakit terdekat.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-white/10 pt-6 text-xs text-slate-500 sm:mt-10 sm:flex-row sm:items-center">
          <p>Pratinjau Demo Penulisan Artikel Harian Satu Persen</p>
          <p>Halaman Demo · Tidak untuk Publikasi</p>
        </div>
      </div>
    </footer>
  );
}
