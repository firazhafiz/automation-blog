# Satu Blog: Sistem Automasi Artikel Blog Harian untuk Satu Persen (Demo)

> **Pratinjau Live Mini App**: [https://automation-blog-navy.vercel.app/](https://automation-blog-navy.vercel.app/)
> *(Dilindungi `noindex, nofollow` serta `robots.txt` agar tidak masuk indeks mesin pencari. Seluruh artikel berhenti di Mini App ini dan tidak diterbitkan ke `satupersen.net`.)*

**Satu Blog** adalah sistem automasi pembuatan artikel blog harian end-to-end beserta Mini App web yang dirancang untuk tim non-teknis (**Finance, Business, Editorial**) maupun tim **Tech** di Satu Persen. Setiap hari secara otomatis, sistem memilih topik relevan, mencegah duplikasi terhadap seluruh artikel blog Satu Persen, meriset sumber ilmiah nyata yang aktif, mencari foto sampul unik bebas hak cipta, menulis artikel sesuai standar **SEO, AEO, dan GEO**, menilai kualitasnya secara hibrida, lalu menyimpannya dalam status **Siap Ditinjau** (atau **Ditahan** bila berisiko tinggi).

---

## 1. Ringkasan Temuan Audit Blog Satu Persen

Sebelum merancang sistem, dilakukan peninjauan terhadap halaman publik `satupersen.net` (mematuhi `robots.txt`, jeda sopan 2 detik per permintaan, dan menyinkronkan **6.129 URL `/blog/*`** dari `sitemap.xml` ke cache database). Rincian lengkap tersedia di [`docs/audit-blog-satupersen.md`](./docs/audit-blog-satupersen.md).

| Area | Temuan Aktual pada 2 Artikel Contoh Publik | Standar Otomatis di Satu Blog |
| :--- | :--- | :--- |
| **SEO** | `<title>` berbeda dari `<h1>` pada artikel *overthinking*; judul artikel *Palangkaraya* 81 karakter; kebocoran tag internal (`blog-studio-*`) di JSON-LD; tautan formulir ditulis berupa URL mentah (`forms.satupersen.net/iht`). | `title === meta_title === h1` (target 45-60 karakter), slug pendek, bersih dari tag internal, internal link memakai anchor text deskriptif ke katalog layanan resmi Satu Persen, dan cek duplikasi terhadap 6.129 artikel + semantik AI. |
| **AEO** | Artikel *Palangkaraya* belum memiliki jawaban singkat 40-60 kata maupun FAQ/JSON-LD `FAQPage`; 0 dari 5 `H2` isi artikel *overthinking* berbentuk pertanyaan `?`; `abstract` JSON-LD terpotong di 500 karakter. | Wajib **Jawaban Singkat 40-60 kata** di awal, minimal 2 `H2` berbentuk pertanyaan (`?`), minimal 3 FAQ, dan JSON-LD `@graph` (`BlogPosting` + `FAQPage` + `Organization`) utuh tanpa terpotong. |
| **GEO** | Belum ada nama peninjau di kedua artikel; artikel *overthinking* belum memiliki *Key Takeaways*; artikel *Palangkaraya* nol sumber riset eksternal. | Minimal **2 sumber riset eksternal terverifikasi aktif (`HTTP 200`)**, *Key Takeaways* di awal, sudut pandang praktis, tanggal terbit & pembaruan, serta label peninjau `[menunggu peninjau dari Satu Persen]`. |
| **Etika Kesehatan Mental** | Pesan layanan krisis pada artikel contoh baru berada di footer situs, belum tertanam langsung di badan artikel kesehatan mental. | **Safety Gate 2-lapis** menahan otomatis topik bunuh diri/menyakiti diri agar tidak ditulis AI, validator larangan diagnosis/janji sembuh, serta kotak darurat **Healing119 (119, tekan 8 / IGD terdekat)** di dalam isi artikel. |

---

## 2. Diagram Alur Kerja Sistem

Sistem memiliki dua jalur eksekusi yang dipisahkan agar mudah dipahami dan diuji:

### 2A. Alur Jadwal Otomatis Harian (Estafet 4-Fase)
Berjalan otomatis setiap hari tanpa sentuhan manusia lewat **Vercel Cron** (utama) dan **GitHub Actions** (cadangan), dilindungi *Daily Idempotency Guard* agar maksimal 1 artikel terjadwal per hari WIB serta dipecah ke 4 fase ringan agar bebas batas timeout 60 detik dan batas 5-hop Vercel.

```mermaid
flowchart TD
    T1["Jadwal Harian Vercel Cron (Utama)\n+ Cadangan GitHub Actions"] --> G1["Penjaga Harian & Pemulihan Run Macet\n(Cek apakah hari ini WIB sudah ada artikel terjadwal)"]
    G1 --> G2{"Sudah terbit 1 artikel\nterjadwal hari ini?"}
    G2 -- "Ya" --> SKIP["Lewati Bersih\n(0 token terpakai)"]
    G2 -- "Belum" --> P1["Fase 1: Tahap 1 & 2\nPilih Topik + Safety Gate 2-Lapis\nCek Duplikasi 6.129 artikel Satu Persen"]
    P1 --> SG{"Topik berisiko tinggi\natau duplikat?"}
    SG -- "Risiko tinggi" --> HOLD["Tahan Otomatis (Status: Ditahan)\nTidak ditulis AI, tunggu manusia"]
    SG -- "Duplikat" --> RETRY["Lewati & Ambil Topik Berikutnya\n(Otomatis ulang maks 3x)"]
    RETRY --> P1
    SG -- "Aman & Unik" --> P2["Fase 2: Tahap 3\nRiset Jurnal Aktif (PubMed, OpenAlex, CrossRef)\n+ Cari Foto Sampul Unik Bebas Hak Cipta"]
    P2 --> P3["Fase 3: Tahap 4\nPenulisan Artikel SEO/AEO/GEO\n(Suara Satu Persen, Anti-Klise AI)"]
    P3 --> P4["Fase 4: Tahap 5 & 6\nAudit Hibrida + Revisi Otomatis (maks 2x)\nSimpan HTML/Markdown/JSON-LD & Catat Biaya"]
    P4 --> DONE["Artikel Terbit di Mini App\n(Status: Siap Ditinjau / Ditahan)"]
```

### 2B. Alur Uji Manual ("Jalankan Sekarang")
Digunakan oleh tim penilai di Mini App untuk menyaksikan seluruh proses dari awal sampai artikel jadi secara langsung (*real-time*) di layar.

```mermaid
flowchart TD
    U1["Pengguna Masukkan Password Demo\n& Klik 'Jalankan Sekarang'"] --> U2{"Password valid &\nkuota harian <= 5x?"}
    U2 -- "Tidak" --> UERR["Tolak Request (401 / 429)\nKuota API tetap terlindungi"]
    U2 -- "Ya" --> S1["Request 1: Tahap 1\nPilih Topik Teratas & Cek Safety Gate"]
    S1 --> S2["Request 2: Tahap 2\nCek Duplikasi 6.129 Artikel + Internal"]
    S2 --> S3["Request 3: Tahap 3\nRiset Sumber Aktif & Foto Sampul Unik"]
    S3 --> S4["Request 4: Tahap 4\nTulis Artikel Lengkap Terstruktur"]
    S4 --> S5["Request 5: Tahap 5\nAudit Kualitas SEO/AEO/GEO & Auto-Revise"]
    S5 --> S6["Request 6: Tahap 6\nSimpan Artikel & Hitung Estimasi Biaya"]
    S6 --> UDONE["Progres 100% di Layar\n& Tombol 'Buka Artikel' Aktif"]
```

---

## 3. Fitur Mini App untuk Pengguna Non-Teknis

* **Beranda (`/`)**: Ringkasan progres jadwal 3 hari, rata-rata skor kualitas, perkiraan biaya, daftar artikel siap ditinjau dengan filter kategori & filter jadwal otomatis, panel **"Jalankan Sekarang"** (terproteksi password + batas 5x/hari) dengan progres 6 tahap langsung di layar, serta tabel perbandingan standar kualitas.
* **Halaman Baca Artikel (`/articles/[slug]`)**: Tampilan blog editorial lengkap (daftar isi sticky, kartu ringkasan, foto sampul unik + `alt text` + kredit foto, Jawaban Singkat 40-60 kata, Poin Penting, CTA layanan resmi Satu Persen, kotak layanan krisis Healing119, FAQ interaktif, sumber rujukan aktif yang bisa diklik), diikuti panel **Skor SEO/AEO/GEO + alasan**, pratinjau **JSON-LD**, serta tombol **Unduh HTML** dan **Unduh Markdown (.md)**.
* **Antrean Topik (`/queue`)**: Daftar topik berikutnya sesuai prioritas, alasan pemilihan, tujuan pencarian pembaca, layanan relevan Satu Persen, serta penanda khusus **Pengawasan Khusus** untuk contoh uji penyaring keamanan.
* **Riwayat & Biaya (`/history`)**: Catatan transparan seluruh eksekusi (`Jadwal Otomatis` vs `Manual`), durasi, biaya per artikel (`Rp` & `USD`), proyeksi bulanan, dan panel pratinjau rincian (sidebar kanan) berisi catatan tiap tahap 1-6 beserta kendala jika ada.

---

## 4. Cara Menjalankan Proyek

### A. Menjalankan Secara Lokal
1. **Prasyarat**: Node.js `20+` (disarankan `22`), akun [Supabase](https://supabase.com/), dan API Key [Google AI Studio (Gemini)](https://aistudio.google.com/).
2. **Clone & instal dependensi**:
   ```bash
   git clone https://github.com/firazhafiz/automation-blog.git
   cd automation-blog
   npm install
   ```
3. **Siapkan database Supabase**:
   Jalankan [`supabase/schema.sql`](./supabase/schema.sql) diikuti [`supabase/seed.sql`](./supabase/seed.sql) di **Supabase SQL Editor**.
4. **Konfigurasi Environment Variables**:
   Salin `.env.example` menjadi `.env.local` lalu isi nilai milik sendiri (jangan pernah commit `.env.local`):
   ```env
   GEMINI_API_KEY=...
   GEMINI_MODEL=gemini-3.5-flash-lite
   SUPABASE_URL=https://<project-id>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=...
   DEMO_RUN_PASSWORD=...
   DEMO_DAILY_RUN_LIMIT=5
   USD_TO_IDR_RATE=16000
   CRON_SECRET=...
   ```
5. **Sinkronisasi cache artikel Satu Persen (1x awal)** & **jalankan aplikasi**:
   ```bash
   npm run sync:sitemap
   npm run dev
   ```
   Buka `http://localhost:3000`. Untuk menguji 1 alur penuh lewat terminal: `npm run run:daily`.

### B. Deploy & Jadwal Otomatis (Vercel + GitHub Actions)
1. Deploy repository ke **Vercel** dan masukkan seluruh environment variables di atas ke **Project Settings -> Environment Variables** (termasuk `CRON_SECRET`).
2. `vercel.json` otomatis mendaftarkan cron harian ke `/api/cron/daily` yang menjalankan **Estafet 4-Fase Seimbang** (Fase 1: Tahap 1-2, Fase 2: Tahap 3, Fase 3: Tahap 4, Fase 4: Tahap 5-6).
3. Tambahkan 3 secret (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) di **GitHub Repository Secrets** sebagai jadwal cadangan pada [`.github/workflows/daily-blog.yml`](./.github/workflows/daily-blog.yml).
4. **Menguji tombol "Jalankan Sekarang"**: Buka halaman utama Mini App, masukkan **password akses demo** (disertakan di email pengumpulan), lalu klik **Jalankan Sekarang**.

---

## 5. Estimasi Biaya Realistis per Artikel & Proyeksi Bulanan

Perhitungan berikut diambil dari **pemakaian token aktual** yang tercatat di database Supabase untuk 1 artikel lengkap 6 tahap (sekitar 1.000+ kata) menggunakan model **`gemini-3.5-flash-lite`** dengan tarif referensi resmi **Gemini Developer API Paid Tier** (`$0.10 / 1M input token`, `$0.40 / 1M output token`, kurs `Rp16.000/USD`):

| Komponen Biaya | Pemakaian Aktual / Artikel | Biaya / Artikel | Proyeksi 30 Artikel / Bulan |
| :--- | :--- | :--- | :--- |
| **Token Input Gemini** (`gemini-3.5-flash-lite`) | ~7.910 - 18.500 token (tergantung revisi) | ~$0.0008 - $0.0019 (Rp13 - Rp30) | ~$0.036 (~Rp580) |
| **Token Output Gemini** (`gemini-3.5-flash-lite`) | ~3.021 - 6.700 token (tergantung revisi) | ~$0.0012 - $0.0027 (Rp19 - Rp43) | ~$0.054 (~Rp860) |
| **Riset Sumber Ilmiah** (PubMed, OpenAlex, CrossRef) | 2-4 kueri + verifikasi `HTTP 200` | Rp0 (API publik gratis) | Rp0 |
| **Foto Sampul Bebas Hak Cipta** (Openverse, Wikimedia, Unsplash) | 1 foto unik terverifikasi | Rp0 (API publik gratis) | Rp0 |
| **Hosting & Database** (Vercel Hobby + Supabase Free) | < 1% batas kuota gratis | Rp0 | Rp0 |
| **Total Referensi Produksi (Model Saat Ini)** | **0x revisi: Rp32-Rp38 · 1x revisi: Rp73** | **Rata-rata ~Rp48 (`~$0.0030`)** | **~Rp1.440 / bulan (`~$0.09`)** |

**Catatan Proyeksi Skala Produksi Satu Persen**:
* Pada mode demo Free Tier (`gemini-3.5-flash-lite`), batas kuotanya **500 permintaan/hari (RPD)** dan **250.000 token/menit (TPM)**; 1 artikel hanya memakai ~6 panggilan (~1,2% kuota harian).
* Jika di produksi tim ingin menaikkan model ke **`gemini-3.5-flash`** (tarif `$0.30` input / `$2.50` output per 1M token), estimasi biayanya tetap sangat terjangkau: sekitar **Rp170 - Rp210 per artikel** (~Rp5.500 - Rp6.300/bulan untuk 30 artikel).
* Jika ingin mengaktifkan **Google Search Grounding** (opsional lewat `ENABLE_GEMINI_GROUNDING=true` pada Paid Tier setelah kuota gratis habis), tambahan biayanya sekitar `$0.035` (~Rp560) per kueri pencarian.

---

## 6. Kelemahan yang Diketahui & Mitigasinya

1. **Batas Waktu 60 Detik & Batas 5-Hop di Vercel Hobby**:
   Saat pengujian live awal, menjalankan seluruh 6 tahap dalam 1 request terkena timeout 60 detik; estafet 6-hop terkena blokir `508 INFINITE_LOOP_DETECTED`; dan penggabungan Tahap 3 + Tahap 4 sempat terhenti saat situs jurnal luar lambat merespons.
   * *Mitigasi*: Sistem dipecah menjadi **Estafet 4-Fase Seimbang** (aman di bawah batas 5-hop, tiap tahap berat mendapat 60 detik penuh sendiri), alamat estafet dikunci ke domain produksi resmi (`VERCEL_PROJECT_PRODUCTION_URL`), dan timeout tiap situs riset dipercepat ke 5-6 detik dengan verifikasi paralel. Di produksi berbayar (Vercel Pro / VPS / worker terpisah), seluruh proses bisa berjalan dalam 1 worker tanpa perlu estafet.
2. **Ketepatan Menit Jadwal di Paket Gratis**:
   Vercel Cron Hobby mengeksekusi jadwal dalam jendela 1 jam (misal jadwal `09.00 WIB` bisa berjalan di menit `09.00-09.59 WIB`), sedangkan GitHub Actions `on: schedule` pada repository baru dapat mengalami penundaan.
   * *Mitigasi*: Menerapkan kombinasi dual-scheduler + **Daily Idempotency Guard** sehingga tetap terbit tepat 1 artikel per hari tanpa duplikasi.
3. **Dominasi Sumber Ilmiah Berbahasa Inggris**:
   PubMed, OpenAlex, dan CrossRef sangat kuat untuk jurnal psikologi/manajemen terverifikasi, namun data lokal spesifik Indonesia (seperti publikasi BPS atau laporan Kemenkes terbaru) tidak selalu terindeks di sana.
   * *Mitigasi*: Mendukung opsi `ENABLE_GEMINI_GROUNDING=true` pada Paid Tier serta ruang tinjauan editor untuk menambahkan data lokal Indonesia sebelum terbit.
4. **Batas Etika Klinis AI**:
   AI tetap tidak dapat menggantikan penilaian klinis psikolog ber-SIPP.
   * *Mitigasi*: Seluruh artikel berhenti di status **Siap Ditinjau** dengan penanda `[menunggu peninjau dari Satu Persen]`, dilindungi Safety Gate 2-lapis, dan dilengkapi kontak krisis Healing119.
5. **Relevansi Visual Foto Sampul Otomatis**:
   Pencarian foto otomatis bebas hak cipta terkadang menghasilkan visual bernuansa umum untuk konsep psikologi yang abstrak.
   * *Mitigasi*: Sistem menjamin foto aktif (`HTTP 200`), bebas hak cipta dengan kredit fotografer, dan anti-duplikasi antar artikel; editor tetap dapat mengganti foto saat tahap kurasi di CMS produksi.

---

## 7. Rencana Integrasi ke Blog Satu Persen

Rencana teknis lengkap untuk menyambungkan pipeline ini secara aman (*draft-only*, tidak langsung publish) ke infrastruktur blog Satu Persen (**Nuxt.js + Ghost CMS `hantu.satupersen.net`**) bersama alur tinjauan psikolog tersedia di [`docs/integrasi-satu-persen.md`](./docs/integrasi-satu-persen.md).
