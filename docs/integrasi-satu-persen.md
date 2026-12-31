# Rencana Integrasi Sistem Automasi ke Blog Satu Persen

Dokumen ini menjelaskan langkah teknis dan operasional untuk menyambungkan sistem automasi **Satu Blog** ke infrastruktur blog produksi Satu Persen secara aman, bertahap, dan **tanpa mengganggu alur kerja editor manusia maupun website utama `satupersen.net`**.

---

## 1. Kondisi Infrastruktur & Prinsip Utama Integrasi

Dari hasil peninjauan halaman publik `satupersen.net` (Langkah 1), blog Satu Persen menggunakan pola **Headless CMS**:
* **Frontend publik (`satupersen.net/blog/*`)**: Berjalan di **Nuxt.js**.
* **Backend CMS & penyimpanan media**: Terindikasi kuat menggunakan **Ghost CMS** (terlihat dari domain media `hantu.satupersen.net/content/images/*`, struktur JSON-LD Ghost, dan penandaan tag operasional).

### Prinsip Utama: *Draft-Only* + *Human-in-the-Loop*
Karena sebagian besar konten Satu Persen menyentuh topik kesehatan mental (*Your Money Your Life / YMYL*), integrasi dirancang dengan 3 aturan keras:
1. **Tidak pernah auto-publish ke publik**: Sistem hanya mengirim artikel ke Ghost CMS sebagai **`status: "draft"`**.
2. **Wajib tinjauan manusia sebelum tayang**: Editor dan psikolog ber-SIPP meninjau akurasi klinis, mengganti penanda `[menunggu peninjau dari Satu Persen]` dengan nama & gelar peninjau asli, lalu menekan **Publish** di Ghost CMS.
3. **Berjalan berdampingan dengan editor manusia**: Tim editorial tetap bebas menulis artikel khusus secara manual di Ghost CMS; sistem automasi mengecek seluruh artikel *Published* maupun *Draft* di Ghost sebelum memilih topik agar keduanya tidak pernah bentrok.

---

## 2. Diagram Arsitektur Integrasi Produksi

```mermaid
flowchart LR
    subgraph AUTO["Jalur Automasi Harian (Worker Produksi)"]
        W1["Penjadwal Harian 09.00 WIB\n(Cloud Run / VPS / Vercel Pro)"] --> W2["Tahap 1 & 2\nPilih Topik + Safety Gate\n+ Cek Duplikasi ke Ghost API"]
        W2 --> W3{"Topik berisiko tinggi?"}
        W3 -- "Ya" --> ALERT["Kirim Tiket Prioritas ke Tim Psikolog\n(Tidak dibuat draf AI)"]
        W3 -- "Tidak" --> W4["Tahap 3, 4, & 5\nRiset Sumber Aktif + Foto Unik\nTulis Artikel + Audit SEO/AEO/GEO"]
        W4 --> W5["Tahap 6: Ghost Admin API\nKirim sebagai status: draft\n+ Tag Internal #auto-draft"]
    end

    subgraph GHOST["Ghost CMS Satu Persen (hantu.satupersen.net)"]
        DRAFT["Tab Drafts Ghost CMS\n(Draf Automasi + Draf Manual Editor)"]
        REV["Tinjauan Editor & Psikolog\nGanti Nama Peninjau & Kurasi Foto"]
        PUB["Klik Publish di Ghost CMS"]
        DRAFT --> REV --> PUB
    end

    subgraph LIVE["Website Publik & Evaluasi"]
        NUXT["satupersen.net/blog/slug\n(Frontend Nuxt.js)"]
        GSC["Google Search Console\nPantau Impresi, Klik, & Ranking"]
        NUXT --> GSC
    end

    W5 --> DRAFT
    W5 --> NOTIF["Notifikasi Slack / Email Redaksi\n(Link Draf, Skor Kualitas, Daftar Riset)"]
    GHOST -. "Ghost Content API\n(Daftar Published + Draft)" .-> W2
    PUB --> NUXT
    GSC -. "Umpan Balik Topik\nBulan Berikutnya" .-> W2
```

---

## 3. Perubahan Teknis yang Dibutuhkan (Minimal & Terisolasi)

Karena arsitektur pipeline kita sudah modular (`step1` sampai `step6`), penyambungan ke blog Satu Persen **tidak perlu mengubah website Nuxt.js sama sekali** dan hanya membutuhkan 3 penyesuaian kecil di sisi automasi:

### A. Upgrade Tahap 2 (Cek Duplikasi Real-Time ke Ghost Content API)
* **Di Demo**: Membaca cache `sitemap.xml` publik (6.129 URL `/blog/*`).
* **Di Produksi**: Mengambil daftar seluruh artikel langsung via **Ghost Content API** (`GET /ghost/api/content/posts/?fields=slug,title,status&limit=all`) atau Admin API untuk mencakup artikel **Published** maupun **Draft**.
* **Manfaat**: Mencegah duplikasi tidak hanya terhadap artikel lama, tetapi juga terhadap draf yang sedang dikerjakan manual oleh editor manusia.

### B. Tambahan Adapter Tahap 6 (Push *Draft-Only* ke Ghost Admin API)
Setelah artikel lulus Tahap 5 (skor SEO/AEO/GEO >= 80 dan lolos seluruh validator wajib), Tahap 6 memanggil `POST https://hantu.satupersen.net/ghost/api/admin/posts/?source=html` menggunakan token **JWT Ghost Admin API** dengan pemetaan berikut:

| Field Output Satu Blog | Field Ghost Admin API | Catatan Perbaikan dari Hasil Audit |
| :--- | :--- | :--- |
| `status` (selalu draf) | `status: "draft"` | Mengunci agar AI tidak pernah menerbitkan langsung ke publik. |
| `title` & `meta_title` | `title` & `meta_title` | 100% sinkron dan ringkas (menghilangkan beda `<title>` vs `<h1>`). |
| `meta_description` | `meta_description` & `custom_excerpt` | Utuh, tidak terpotong di tengah kalimat. |
| `slug` | `slug` | Pendek dan bersih (kebab-case <= 60 karakter). |
| `content_html` (body) | `html` | Lengkap dengan Jawaban Singkat 40-60 kata, Poin Penting, CTA layanan resmi, kotak darurat Healing119, FAQ, dan Referensi aktif. |
| `hero_image_url`, `alt`, `caption` | `feature_image`, `feature_image_alt`, `feature_image_caption` | Foto sampul terlebih dahulu diunggah ke media Ghost melalui **`Ghost Images API`** (`POST /ghost/api/admin/images/upload/`) agar aset tersimpan di `hantu.satupersen.net` dan tidak bergantung pada tautan server eksternal. |
| Kategori & Penanda Internal | `tags` (`["Kesehatan Mental", "#auto-draft", "#needs-review"]`) | **Solusi kebocoran tag `blog-studio-*`**: Tag operasional memakai awalan `#` (*Ghost Internal Tags*), sehingga otomatis disembunyikan dari tampilan publik dan JSON-LD. |
| `json_ld` (`BlogPosting` + `FAQPage`) | `codeinjection_head` | Memastikan setiap artikel (termasuk B2B/Perusahaan) memiliki `FAQPage` dan `reviewedBy` yang valid. |

**Contoh ringkas payload ke Ghost Admin API**:
```json
{
  "posts": [
    {
      "title": "Cara Mengatasi Decision Fatigue di Tempat Kerja",
      "meta_title": "Cara Mengatasi Decision Fatigue di Tempat Kerja",
      "meta_description": "Pelajari penyebab decision fatigue di kantor, dampaknya pada kualitas keputusan, serta langkah praktis menguranginya.",
      "slug": "cara-mengatasi-decision-fatigue-tempat-kerja",
      "status": "draft",
      "tags": [
        { "name": "Pengembangan Diri" },
        { "name": "#auto-draft" },
        { "name": "#needs-editorial-review" }
      ],
      "feature_image": "https://...",
      "feature_image_alt": "...",
      "feature_image_caption": "...",
      "html": "<article>...</article>",
      "codeinjection_head": "<script type=\"application/ld+json\">...</script>"
    }
  ]
}
```

### C. Pemindahan Eksekutor ke Worker Produksi
* Di demo gratis (Vercel Hobby), kita memakai Estafet 4-Fase untuk menghormati batas 60 detik.
* Di produksi Satu Persen, skrip `scripts/run-daily.ts` cukup dijalankan langsung di **1 worker terjadwal** (misal Google Cloud Run Job, VPS internal, atau Vercel Pro 300 detik) sehingga tidak memerlukan estafet multi-hop dan jadwal berjalan tepat pada menit `09:00:00 WIB`.

---

## 4. Alur Kerja Tim Editorial & Psikolog Sehari-Hari

1. **Pukul 09.00 WIB**: Sistem selesai membuat 1 draf baru di tab **Drafts** Ghost CMS dan mengirim notifikasi ringkas ke channel **Slack / Email Redaksi** (berisi link draf Ghost, skor SEO/AEO/GEO + alasannya, dan daftar tautan rujukan riset).
2. **Tinjauan Editor (5-10 menit)**:
   * Mengecek alur bahasa, kecocokan tautan layanan Satu Persen, serta mengganti foto sampul bila ingin memakai ilustrasi khusus *brand guideline* Satu Persen.
3. **Tinjauan Psikolog (Khusus Kategori Kesehatan Mental)**:
   * Memverifikasi akurasi klinis, memastikan tidak ada klaim medis berlebihan, dan mengganti tulisan `[menunggu peninjau dari Satu Persen]` menjadi nama & gelar peninjau resmi (misalnya *"Ditinjau oleh [Nama], M.Psi., Psikolog"*).
4. **Publikasi**: Editor menghapus tag `#needs-editorial-review`, lalu menekan **Publish**. Frontend Nuxt.js otomatis menayangkan artikel di `satupersen.net/blog/<slug>`.
5. **Penanganan Topik Risiko Tinggi (Safety Gate)**: Jika sistem mendeteksi topik bunuh diri/menyakiti diri, **tidak ada draf AI yang dikirim ke Ghost**; notifikasi langsung diarahkan ke tim klinis agar ditulis secara manual oleh manusia.

### Skenario Penolakan & Revisi Editorial di Ghost CMS
Agar editor dan psikolog memiliki kendali penuh atas setiap draf yang masuk, integrasi mendukung 4 skenario tindak lanjut:

| Skenario | Aksi Editor / Psikolog di Ghost CMS | Respons Otomatis Sistem |
| :--- | :--- | :--- |
| **Edit Ringan (Paling Cepat)** | Memoles kalimat, mengganti ilustrasi brand, atau menjadwalkan tayang belakangan (*Scheduled Publish*) langsung di editor Ghost. | Tidak perlu memicu AI ulang; perubahan langsung tersimpan di Ghost (2-3 menit). |
| **Tulis Ulang dengan Catatan (`#request-revise`)** | Menulis masukan spesifik (misal penyederhanaan istilah klinis atau tambahan contoh lokal) lalu memberi tag `#request-revise`. | Memanggil kembali mode revisi yang sudah tersedia di `step4-write.ts` (`revisionFeedback` + `previousDraft`) dengan sumber riset aktif yang sama, lalu memperbarui draf via `PUT /ghost/api/admin/posts/{id}/`. |
| **Tolak & Ganti Topik (`#reject-topic`)** | Menghapus draf atau memberi tag `#reject-topic` bila momentum/topik kurang sesuai arah konten. | Webhook Ghost menandai topik berstatus `rejected` agar tidak diusulkan AI lagi, lalu opsional langsung memproses topik prioritas berikutnya. |
| **Eskalasi Manual Psikolog (`#escalate-clinical`)** | Menandai topik yang ternyata terlalu kompleks secara klinis meski lolos penyaring awal. | Draf AI diarsipkan dan dialihkan menjadi penugasan penulisan manual tim psikolog. |

---

## 5. Rencana Implementasi Bertahap (4 Minggu)

| Tahap | Jadwal | Target & Aktivitas Utama | Kriteria Lanjut |
| :--- | :--- | :--- | :--- |
| **Fase 1: Shadow Mode** | Minggu 1 | Hubungkan Ghost Staging / Admin API dalam mode `draft` saja. Jalankan 3-5 draf untuk kalibrasi gaya bahasa dengan editor & psikolog. | Editor menilai >= 80% draf membutuhkan revisi minor (< 15 menit/artikel). |
| **Fase 2: Pilot Terbatas** | Minggu 2 | Terbitkan 3 artikel/minggu (1 Kesehatan Mental, 1 Pengembangan Diri, 1 Perusahaan) setelah ditinjau manusia. Aktifkan notifikasi Slack. | 0 masalah tampilan di Nuxt.js, JSON-LD lolos *Google Rich Results Test*, 0 kebocoran tag internal. |
| **Fase 3: Harian Penuh** | Minggu 3 | Naikkan ke 1 draf otomatis/hari (09.00 WIB) di worker produksi. Opsional aktifkan `UNSPLASH_ACCESS_KEY` / `ENABLE_GEMINI_GROUNDING=true` untuk data lokal Indonesia. | SLA tinjauan editorial stabil dan tingkat keberhasilan cron >= 95%. |
| **Fase 4: Evaluasi & Optimasi** | Minggu 4+ | Hubungkan **Google Search Console API** dan pasang parameter **UTM bersih pada CTA layanan** (misal `/layanan/konsultasi/konseling` atau `/in-house-training`) untuk mengukur impresi, CTR, dan konversi prospek terhadap biaya AI (±Rp35/artikel). | Terukur ROI konten organik dan umpan balik topik bulan berikutnya. *(Tahap lanjutan setelah stabil: mode pembaruan/Content Refresh pada 6.129 artikel lama.)* |

---

## 6. Keamanan, Pengendalian Biaya, & Rollback

* **Prinsip Hak Akses Minimal**: Membuat Custom Integration khusus di Ghost Admin hanya untuk pembuatan `draft` (tanpa akses hapus artikel tayang atau ubah pengaturan situs). Seluruh kredensial (`GEMINI_API_KEY`, `GHOST_ADMIN_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) disimpan di Secret Manager server.
* **Kontrol Biaya Otomatis**: Tetap mempertahankan batas maksimal 1 artikel terjadwal/hari (*Daily Idempotency Guard*), batas revisi otomatis maksimal 2x, dan pencatatan biaya per artikel di tabel `automation_runs` sehingga tim Finance bisa memantau realisasi anggaran bulanan kapan saja.
* **Rollback Instan (0 Risiko ke Situs Utama)**: Jika sewaktu-waktu automasi ingin dihentikan sementara, tim Tech cukup menonaktifkan cron job atau mencabut *Ghost Custom Integration Key* dalam 1 klik. Seluruh artikel yang sudah tayang di `satupersen.net` tidak akan terdampak sedikit pun.
