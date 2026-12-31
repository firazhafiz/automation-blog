# Audit Blog Satu Persen & Dasar Standar Kualitas Automasi

Dokumen ini merangkum hasil audit terhadap halaman publik blog Satu Persen (`satupersen.net`) yang menjadi dasar perancangan aturan, prompt, dan validator otomatis (SEO, AEO, GEO, serta keamanan topik kesehatan mental) dalam sistem ini.

---

## 1. Metodologi & Kepatuhan Crawl

- Memeriksa `https://satupersen.net/robots.txt` sebelum membaca halaman publik.
  - **Diizinkan**: `/blog` dan `/sitemap.xml`.
  - **Dilarang (dihormati sepenuhnya di kode)**: `/ads/test`, `/dashboard`, `/sign-in`, `/sign-up`, `/order/`, `/ruang-konsultasi`, `/*/daftar`.
- Memberi jeda **2 detik antar permintaan** saat mengambil halaman publik untuk riset.
- Tidak mengirim form, tidak menjalankan alat tes/psikotes, dan tidak melakukan publikasi apa pun ke website Satu Persen.

---

## 2. Ringkasan Infrastruktur & Inventaris Sitemap

| Aspek                           | Temuan Aktual                                                                                                                                                                                                                                                                                                                                                                                                        | Implikasi ke Automasi Kita                                                                                              |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| **Skala Sitemap**               | `6.385` URL total (`6.135` artikel `/blog/...` dan `250` halaman non-blog/layanan)                                                                                                                                                                                                                                                                                                                                   | Pengecekan duplikasi menggunakan cache `sitemap.xml` di Supabase (1x sync ringan, tidak perlu scraping berulang).       |
| **Stack Web & CMS**             | Frontend **Nuxt.js** (`__NUXT__`, `/_nuxt/`) dengan media/CMS di **`hantu.satupersen.net`** (indikasi kuat **Ghost CMS**)                                                                                                                                                                                                                                                                                            | Menjadi acuan arsitektur nyata pada dokumen rencana integrasi (_draft-only_ via Ghost Admin API).                       |
| **URL Layanan Resmi**           | Konseling (`/layanan/konsultasi/konseling`), Online Mentoring (`/layanan/konsultasi/online-mentoring`), Psikotes Gratis (`/psikotes-online-gratis`), Psikotes Premium (`/psikotes-online-premium`), Kelas Online (`/kelas-online`), In-House Training (`/in-house-training`), Konseling Karyawan (`/konseling-karyawan`), Psikotes Perusahaan (`/psikotes-perusahaan`), Speaking Engagement (`/speaking-engagement`) | Dijadikan katalog _allowlist_ internal link agar setiap tautan layanan di artikel selalu relevan dan valid (bukan 404). |
| **Teks Disclaimer Krisis Asli** | _"Kalau kamu sedang mengalami krisis psikologis yang mengancam hidupmu, layanan ini tidak direkomendasikan. Segera hubungi 119 lalu tekan 8 (Healing119, Kemenkes RI), gratis 24 jam, atau datangi IGD rumah sakit terdekat."_                                                                                                                                                                                       | Disertakan secara eksplisit di dalam badan artikel kesehatan mental (bukan hanya di footer).                            |

---

## 3. Perbandingan 2 Artikel Contoh + Temuan Tambahan

### A. Contoh 1 — _Kapan Overthinking Perlu Ditangani Profesional_

URL: `https://satupersen.net/blog/kapan-overthinking-perlu-ditangani-profesional`

- **Yang sudah baik**:
  - Paragraf pertama langsung menjawab inti pertanyaan dalam **48 kata** (masuk target AEO 40–60 kata).
  - Sudah memiliki bagian FAQ, JSON-LD `BlogPosting` & `FAQPage` valid, nama penulis (`Jovan Hendriawan`), gaya bahasa hangat memakai `"kamu"` (18× `"kamu"`, 0× `"Anda"`), dan 1 rujukan jurnal ilmiah (_Nature Reviews Psychology_, 2025).
- **Yang perlu diperbaiki (dari brief)**:
  - **Judul di Google (`<title>`) berbeda dari judul halaman (`<h1>` & `og:title`)**: `<title>` berbunyi _"Kapan Overthinking Perlu Ditangani Profesional? Tanda dan Langkahnya"_ (68 karakter), sedangkan `<h1>` berbunyi _"Sering Overthinking? Kenali Kapan Kamu Perlu Bantuan Profesional"_.
  - **Belum ada nama peninjau** (`reviewer` / `reviewedBy`) pada halaman maupun JSON-LD.
- **Temuan tambahan kita sendiri**:
  1. **Kebocoran tag operasional internal ke publik & JSON-LD**: `keywords` dan `genre` pada JSON-LD serta tag halaman menampilkan kode sistem seperti `blog-studio-konseling`, `studio-cluster-kecemasan-overthinking`, dan `blog-studio-day-2026-12-20`. Ini mengaburkan sinyal topik bagi mesin pencari dan AI.
  2. **Field `abstract` pada JSON-LD terpotong di tengah kalimat** (dipotong mentah di 500 karakter: `"...muncul saat kita"`).
  3. **Belum ada `Key Takeaways`** untuk skimming cepat dan ekstraksi ringkasan AI (GEO/AEO).
  4. **Mayoritas `H2` masih berbentuk kalimat pernyataan**, bukan pertanyaan yang dicari pengguna (0 dari 5 `H2` isi menggunakan format pertanyaan `?`).
  5. **Disclaimer krisis hanya diletakkan di footer global**, bukan di dalam struktur badan artikel kesehatan mental sehingga rawan terlewat saat konten diekspor atau di-parse AI.
  6. **Rujukan ilmiah eksternal baru 1 jurnal** (tautan eksternal lainnya hanya video YouTube internal & kredit foto Pexels); topik kesehatan mental (YMYL) jauh lebih kuat dengan minimal 2–3 sumber otoritatif independen.

### B. Contoh 2 — _In-House Training Team Building di Palangkaraya_

URL: `https://satupersen.net/blog/in-house-training-team-building-karyawan-palangkaraya`

- **Yang sudah baik**:
  - Sudah memiliki `Key Takeaways`, nama penulis (`Moch Andika Julian`), JSON-LD `BlogPosting`, gaya formal B2B (`"Anda"` 22×), dan `<title>` sinkron dengan `<h1>`.
- **Yang perlu diperbaiki (dari brief)**:
  - **Belum ada bagian FAQ** dan **tidak memiliki JSON-LD `FAQPage`**.
- **Temuan tambahan kita sendiri**:
  1. **Judul terlalu panjang (81 karakter)** — melebihi batas ideal tampilan Google SERP (50–60 karakter) dan slug cukup panjang (57 karakter).
  2. **Tidak ada _Direct Answer_ 40–60 kata di awal**: Paragraf pembuka hanya narasi latar Kota Palangkaraya, tidak langsung menjawab inti pencarian.
  3. **Duplikasi struktur heading & nuansa terlalu promosional**: Muncul dua `H2` yang hampir identik (_"Keunggulan In-House Training Satu Persen"_ dan _"Keunggulan IHT Satu Persen"_), total 22 heading yang terasa templatik.
  4. **Nol referensi eksternal/data riset (GEO sangat lemah)**: Satu-satunya tautan eksternal adalah link WhatsApp (`wa.me/...`); klaim produktivitas dan retensi karyawan tidak didukung data/riset independen (misal Gallup, SHRM, HBR, BPS).
  5. **Internal link belum mengarah ke halaman layanan `/in-house-training`**, melainkan menuliskan URL mentah `https://forms.satupersen.net/iht` tanpa _anchor text_ deskriptif.
  6. **Pola kanibalisasi _programmatic SEO_ di sitemap**: Ditemukan ratusan artikel serupa berpola `in-house-training-<topik>-<kota>` (termasuk sufiks `-2` seperti `-kupang-2`, `-salatiga-2`, `-nabire-2`), menegaskan perlunya **cek duplikasi berbasis kata kunci + semantik**.

---

## 4. Pemetaan Temuan Audit → Standar & Validator Otomatis Kita

| Area                          | Masalah yang Ditemukan di Blog Saat Ini                                                                                             | Aturan & Validator Otomatis di Pipeline Kita                                                                                                                                                                                                                                                                                          |
| :---------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **SEO**                       | `<title>` ≠ `<h1>`, judul > 60 karakter, tag internal bocor (`blog-studio-*`), anchor link mentah, potensi duplikasi topik          | Wajib `title === meta_title === h1` (40–65 karakter); `meta_description` 110–160 karakter; slug pendek ≤ 60 karakter; filter larangan tag internal di `keywords`/JSON-LD; internal link memakai _anchor text_ deskriptif ke katalog URL resmi Satu Persen; `alt text` deskriptif; dedup terhadap 6.135 URL sitemap + cek semantik AI. |
| **AEO**                       | Tidak ada jawaban 40–60 kata (Contoh 2), H2 jarang berbentuk pertanyaan, tidak ada FAQ & `FAQPage` (Contoh 2), `abstract` terpotong | Validator kode memastikan `direct_answer` tepat **40–60 kata**; minimal 2 `H2` berbentuk pertanyaan (`?`); nol `H2` duplikat; wajib ≥ 3 FAQ; JSON-LD `@graph` valid (`BlogPosting` + `FAQPage` + `Organization`) dengan `abstract` utuh.                                                                                              |
| **GEO**                       | Referensi eksternal minim/nol (Contoh 2), belum ada `Key Takeaways` (Contoh 1), belum ada kolom peninjau                            | Riset sumber via Gemini Search Grounding + **URL Resolver & HTTP 200 Verifier** (wajib ≥ 2 sumber eksternal aktif & kredibel); wajib `Key Takeaways`; definisi/angka bersumber; penulis, tanggal terbit/pembaruan, dan peninjau `[Menunggu peninjau dari Satu Persen]`.                                                               |
| **Kesehatan Mental & Safety** | Disclaimer hanya di footer global; risiko halusinasi klinis atau topik sensitif                                                     | Box **Disclaimer Krisis Healing119** ditanam langsung di dalam isi artikel kesehatan mental; validator larangan diagnosis/janji kesembuhan; **Safety Gate 2-lapis** menahan otomatis topik bunuh diri / menyakiti diri untuk tinjauan manusia.                                                                                        |
