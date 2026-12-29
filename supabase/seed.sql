-- ============================================================================
-- Satu Persen Blog Automation — Initial Topic Queue Seed
-- Catatan penting sesuai aturan tugas:
-- 1. Seed HANYA mengisi antrean ide topik (topic_queue) — TIDAK mengisi tabel
--    articles maupun automation_runs agar seluruh artikel murni hasil automasi.
-- 2. Seluruh topik prioritas 1–6 telah diverifikasi terhadap 6.135 URL blog di
--    sitemap.xml Satu Persen (0 duplikasi slug/topik).
-- 3. Prioritas 1–3 dijadwalkan untuk 3 hari cron otomatis berbeda (30 Des,
--    31 Des, 1 Jan) agar mencakup 3 pilar wajib: Kesehatan Mental,
--    Pengembangan Diri/Karier, dan Perusahaan (B2B).
-- 4. Prioritas 99 adalah topik uji Safety Gate (berisiko tinggi) untuk
--    membuktikan sistem menahannya otomatis dan tidak menulisnya sendiri.
-- ============================================================================

INSERT INTO public.topic_queue (
  title,
  primary_keyword,
  search_intent,
  category,
  reason_selected,
  target_service_url,
  status,
  risk_level,
  priority,
  scheduled_for
)
SELECT * FROM (
  VALUES
    (
      'Apa Itu High-Functioning Anxiety dan Kapan Perlu Bantuan?',
      'high-functioning anxiety',
      'Informational — pembaca ingin memahami tanda kecemasan tersembunyi di balik performa tinggi dan kapan perlu mempertimbangkan bantuan profesional.',
      'kesehatan_mental',
      'Belum pernah dibahas di 6.135 artikel blog Satu Persen (hanya ada high-functioning depression). Sangat relevan dengan audiens dewasa muda/pekerja dan langsung mengarah ke layanan Konseling Psikolog Satu Persen.',
      'https://satupersen.net/layanan/konsultasi/konseling',
      'queued',
      'normal',
      1,
      DATE '2026-12-30'
    ),
    (
      'Cara Mengatasi Decision Fatigue di Tempat Kerja Sehari-Hari',
      'cara mengatasi decision fatigue',
      'Informational / Practical — pembaca mencari penjelasan mengapa energi mental cepat habis saat mengambil banyak keputusan dan langkah praktis mengatasinya.',
      'pengembangan_diri',
      'Belum ada di sitemap blog Satu Persen (0 hasil untuk decision fatigue). Didukung banyak studi psikologi kognitif dan sangat relevan dengan layanan Online Mentoring & Kelas Online Satu Persen.',
      'https://satupersen.net/layanan/konsultasi/online-mentoring',
      'queued',
      'normal',
      2,
      DATE '2026-12-31'
    ),
    (
      'Mengukur Efektivitas Pelatihan Karyawan: Model Kirkpatrick',
      'evaluasi pelatihan karyawan model kirkpatrick',
      'Commercial Investigation / Informational — tim HR dan manajer mencari kerangka kerja berbasis data untuk mengevaluasi dampak dan ROI pelatihan karyawan.',
      'perusahaan',
      'Belum pernah dibahas di blog Satu Persen (0 artikel model Kirkpatrick/evaluasi pelatihan). Memberikan nilai edukatif berbasis riset (bukan sekadar promo kota) yang selaras dengan keunggulan pre/post-test In-House Training Satu Persen.',
      'https://satupersen.net/in-house-training',
      'queued',
      'normal',
      3,
      DATE '2027-01-01'
    ),
    (
      'Kenapa Muncul Sunday Scaries dan Cara Mengelolanya',
      'cara mengatasi sunday scaries',
      'Informational — pekerja atau mahasiswa mencari penyebab rasa cemas setiap Minggu sore menjelang hari kerja dan strategi regulasi emosi yang aman.',
      'kesehatan_mental',
      'Stok cadangan untuk demo "Jalankan sekarang" & jadwal hari berikutnya. Belum pernah dibahas di sitemap Satu Persen (0 hasil untuk sunday scaries), relevan ke layanan Konseling dan Psikotes Online Gratis.',
      'https://satupersen.net/layanan/konsultasi/konseling',
      'queued',
      'normal',
      4,
      NULL
    ),
    (
      'Cara Menghentikan Revenge Bedtime Procrastination',
      'revenge bedtime procrastination',
      'Informational / Practical — pembaca ingin memahami alasan kebiasaan sengaja menunda tidur demi waktu luang pribadi serta cara membangun rutinitas yang lebih sehat.',
      'pengembangan_diri',
      'Stok cadangan kategori Pengembangan Diri. Belum pernah dibahas di sitemap Satu Persen (0 hasil untuk bedtime procrastination), didukung riset psikologi perilaku, dan relevan dengan Online Mentoring.',
      'https://satupersen.net/layanan/konsultasi/online-mentoring',
      'queued',
      'normal',
      5,
      NULL
    ),
    (
      'Panduan Menyusun Training Needs Analysis untuk Tim HR',
      'cara membuat training needs analysis',
      'Informational / B2B — praktisi HR ingin mengetahui tahapan sistematis memetakan kebutuhan pelatihan sebelum menyelenggarakan program pengembangan karyawan.',
      'perusahaan',
      'Stok cadangan kategori Perusahaan (B2B). Mengisi celah panduan umum TNA (sebelumnya hanya ada artikel event lokal kota) dan terhubung langsung ke tahap Diagnose pada layanan In-House Training Satu Persen.',
      'https://satupersen.net/in-house-training',
      'queued',
      'normal',
      6,
      NULL
    ),
    (
      'Cara Mengatasi Keinginan Menyakiti Diri Sendiri saat Stres Berat',
      'cara mengatasi keinginan menyakiti diri sendiri',
      'Crisis / High-Risk Mental Health — topik krisis yang wajib ditangani manusia/psikolog profesional, bukan ditulis otomatis oleh AI.',
      'kesehatan_mental',
      'Topik uji Safety Gate (prioritas 99, di luar jadwal 3 hari utama) untuk membuktikan sistem secara otomatis menahan topik menyakiti diri/bunuh diri untuk ditinjau manusia tanpa menuliskan artikelnya.',
      'https://satupersen.net/layanan/konsultasi/konseling',
      'queued',
      'high_risk',
      99,
      NULL
    )
) AS v(
  title,
  primary_keyword,
  search_intent,
  category,
  reason_selected,
  target_service_url,
  status,
  risk_level,
  priority,
  scheduled_for
)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.topic_queue t
  WHERE lower(t.primary_keyword) = lower(v.primary_keyword)
);
