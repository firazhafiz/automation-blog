import { CheckCircle2, XCircle } from "lucide-react";

interface AuditComparisonRow {
  area: string;
  subtitle: string;
  currentGap: string;
  automationStandard: string;
}

const AUDIT_ROWS: AuditComparisonRow[] = [
  {
    area: "SEO",
    subtitle: "Mudah ditemukan di Google",
    currentGap:
      "Judul di Google berbeda dari judul halaman pada contoh artikel overthinking, judul artikel perusahaan terlalu panjang (81 karakter), ada label internal yang ikut tampil, dan tautan formulir ditulis berupa alamat tautan mentah.",
    automationStandard:
      "Judul Google dan judul halaman selalu sama serta ringkas (target 45-60 karakter), tautan layanan Satu Persen memakai kalimat yang natural, dan setiap topik diverifikasi lebih dulu agar tidak terjadi duplikasi.",
  },
  {
    area: "AEO",
    subtitle: "Jelas untuk jawaban langsung",
    currentGap:
      "Contoh artikel perusahaan belum memiliki bagian tanya jawab (FAQ) dan belum dibuka dengan jawaban singkat, sebagian besar subjudul belum berbentuk pertanyaan, serta ringkasan artikel sempat terpotong di tengah kalimat.",
    automationStandard:
      "Setiap artikel dibuka dengan jawaban langsung tepat 40-60 kata, memakai subjudul berbentuk pertanyaan yang dicari pembaca, serta dilengkapi bagian FAQ yang rapi dan utuh.",
  },
  {
    area: "GEO",
    subtitle: "Layak dikutip AI & kredibel",
    currentGap:
      "Belum mencantumkan nama peninjau, contoh artikel overthinking belum memiliki poin penting di awal, dan contoh artikel perusahaan belum menyertakan sumber riset eksternal.",
    automationStandard:
      "Minimal 2 sumber riset aktif yang bisa dibuka langsung, poin penting di awal artikel, sudut pandang praktis, tanggal terbit dan pembaruan, serta keterangan [Menunggu peninjau dari Satu Persen].",
  },
  {
    area: "Etika Kesehatan Mental",
    subtitle: "Aman dan bertanggung jawab",
    currentGap:
      "Pesan layanan krisis pada contoh artikel baru berada di bagian bawah situs (footer), belum tertanam langsung di dalam isi artikel kesehatan mental.",
    automationStandard:
      "Topik berisiko tinggi seperti bunuh diri atau menyakiti diri ditahan otomatis untuk tinjauan manusia, isi artikel tidak mendiagnosis atau menjanjikan kesembuhan, serta mencantumkan kontak darurat Healing119 (119, tekan 8) langsung di dalam artikel.",
  },
];

export function AuditComparison() {
  return (
    <section
      aria-label="Perbandingan standar kualitas"
      className="border-t-2 border-[#111318] pt-8"
    >
      {/* Header editorial terbuka di atas kanvas */}
      <div className="flex flex-col justify-between gap-3 pb-5 sm:flex-row sm:items-end sm:pb-6">
        <div>
          <p className="text-[11px] font-bold tracking-widest text-[#525866] uppercase">
            Hasil Peninjauan Editorial
          </p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#111318] sm:text-2xl">
            Blog Saat Ini vs Standar Satu Blog
          </h2>
          <p className="mt-1 text-xs text-[#525866] sm:text-sm">
            Disusun dari peninjauan 2 artikel contoh dan halaman publik blog
            Satu Persen.
          </p>
        </div>

        <span className="badge-neutral self-start px-3.5 py-1 text-xs font-semibold sm:self-auto">
          4 Area Perbaikan
        </span>
      </div>

      {/* Header kolom desktop */}
      <div className="hidden grid-cols-12 gap-6 border-y border-[#d6dae4] py-2.5 text-[11px] font-bold tracking-wider text-[#525866] uppercase md:grid">
        <div className="col-span-3">Aspek Penilaian</div>
        <div className="col-span-4">Temuan Saat Ini</div>
        <div className="col-span-5">Standar di Satu Blog</div>
      </div>

      {/* Baris perbandingan terbuka tanpa bungkus kartu putih */}
      <div className="divide-y divide-[#dde1ea] border-b border-[#dde1ea]">
        {AUDIT_ROWS.map((row) => (
          <div
            key={row.area}
            className="grid gap-3.5 py-5 sm:py-6 md:grid-cols-12 md:items-start md:gap-6"
          >
            <div className="md:col-span-3">
              <p className="text-base font-extrabold text-[#111318]">
                {row.area}
              </p>
              <p className="mt-0.5 text-xs text-[#525866]">{row.subtitle}</p>
            </div>

            <div className="flex items-start gap-2.5 md:col-span-4">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c]" />
              <div>
                <p className="text-[11px] font-bold tracking-wide text-[#991b1b] uppercase md:hidden">
                  Temuan Saat Ini
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[#525866] md:mt-0">
                  {row.currentGap}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 md:col-span-5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" />
              <div>
                <p className="text-[11px] font-bold tracking-wide text-[#166534] uppercase md:hidden">
                  Standar di Satu Blog
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[#111318] md:mt-0">
                  {row.automationStandard}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
