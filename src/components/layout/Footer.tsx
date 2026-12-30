import Link from "next/link";
import { Quote } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-white/10 bg-[#111318] text-slate-300">
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Kiri: Brand Satu Blog (Referensi 2 — Snappy Reader footer gelap) */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#facc15] text-[#111318]">
                <Quote className="h-4 w-4 fill-current" />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-white">
                Satu Blog
              </span>
              <span className="rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#fde047] uppercase">
                Demo
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              Mini app demonstrasi sistem automasi artikel blog harian untuk
              Satu Persen dengan standar kualitas{" "}
              <strong className="text-slate-200">SEO, AEO, dan GEO</strong>,
              verifikasi sumber aktif HTTP 200, serta Safety Gate kesehatan
              mental.
            </p>
          </div>

          {/* Tengah: Tautan Cepat */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Menu Utama
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <Link href="/" className="transition-colors hover:text-[#facc15]">
                  Ringkasan & Artikel Jadi
                </Link>
              </li>
              <li>
                <Link
                  href="/queue"
                  className="transition-colors hover:text-[#facc15]"
                >
                  Antrean Topik & Safety Gate
                </Link>
              </li>
              <li>
                <Link
                  href="/history"
                  className="transition-colors hover:text-[#facc15]"
                >
                  Riwayat Automasi & Biaya
                </Link>
              </li>
              <li>
                <Link
                  href="/api/health"
                  className="transition-colors hover:text-[#facc15]"
                >
                  Status Sistem (/api/health)
                </Link>
              </li>
            </ul>
          </div>

          {/* Kanan: Kepatuhan Demo */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase">
              Kepatuhan & Batasan Demo
            </h3>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
              <li>
                • Seluruh artikel berhenti di Mini App ini (tidak menerbitkan
                apa pun ke <span className="text-slate-200">satupersen.net</span>).
              </li>
              <li>
                • Dilindungi <code className="text-[#fde047]">noindex, nofollow</code>{" "}
                & <code className="text-[#fde047]">robots.txt</code> agar tidak
                masuk indeks Google.
              </li>
              <li>
                • Peninjau klinis bertanda{" "}
                <span className="text-slate-200">
                  [menunggu peninjau dari Satu Persen]
                </span>{" "}
                + layanan krisis Healing119 (119 tekan 8).
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            Satu Blog — Tugas Kandidat Intern IT Developer (Blog Automation Demo)
          </p>
          <p>Next.js • Supabase • Gemini 3.5 Flash Lite</p>
        </div>
      </div>
    </footer>
  );
}
