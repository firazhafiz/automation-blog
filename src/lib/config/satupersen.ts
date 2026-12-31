export type ArticleCategory =
  | "kesehatan_mental"
  | "pengembangan_diri"
  | "perusahaan";

export interface CategoryMeta {
  id: ArticleCategory;
  label: string;
  shortLabel: string;
  pronounRule: "kamu" | "formal_b2b";
  toneGuidance: string;
  requiresCrisisDisclaimer: boolean;
}

export const CATEGORY_META: Record<ArticleCategory, CategoryMeta> = {
  kesehatan_mental: {
    id: "kesehatan_mental",
    label: "Kesehatan Mental",
    shortLabel: "Kesehatan Mental",
    pronounRule: "kamu",
    toneGuidance:
      "Bahasa Indonesia santai, hangat, empatik, dan non-menghakimi. Wajib menyapa pembaca dengan 'kamu' (jangan pakai 'Anda'). Hindari mendiagnosis atau menjanjikan kesembuhan.",
    requiresCrisisDisclaimer: true,
  },
  pengembangan_diri: {
    id: "pengembangan_diri",
    label: "Pengembangan Diri & Karier",
    shortLabel: "Pengembangan Diri",
    pronounRule: "kamu",
    toneGuidance:
      "Bahasa Indonesia santai, reflektif, praktis, dan suportif. Wajib menyapa pembaca dengan 'kamu' (jangan pakai 'Anda'). Fokus pada langkah konkret yang bisa langsung dipraktikkan.",
    requiresCrisisDisclaimer: false,
  },
  perusahaan: {
    id: "perusahaan",
    label: "Perusahaan & B2B",
    shortLabel: "Perusahaan (B2B)",
    pronounRule: "formal_b2b",
    toneGuidance:
      "Bahasa Indonesia profesional, lugas, dan berbasis data/riset untuk HR, manajer, atau pimpinan perusahaan. Boleh menggunakan sapaan 'Anda' secara konsisten, informatif tanpa terasa seperti iklan promosi semata.",
    requiresCrisisDisclaimer: false,
  },
};

export const SATUPERSEN_SITE = {
  name: "Satu Persen",
  legalName: "Satu Persen - Indonesian Life School",
  url: "https://satupersen.net",
  blogUrl: "https://satupersen.net/blog",
  sitemapUrl: "https://satupersen.net/sitemap.xml",
  robotsUrl: "https://satupersen.net/robots.txt",
  logoUrl: "https://satupersen.net/logo.png",
  sameAs: [
    "https://x.com/satupersen_id",
    "https://www.instagram.com/satupersenofficial/",
    "https://www.linkedin.com/company/satu-persen-indonesian-life-school/",
  ],
} as const;

/**
 * Daftar path yang dilarang pada https://satupersen.net/robots.txt
 * (terverifikasi saat Audit Langkah 1).
 */
export const SATUPERSEN_DISALLOWED_PATHS = [
  "/ads/test",
  "/dashboard",
  "/sign-in",
  "/sign-up",
  "/order/",
  "/ruang-konsultasi",
] as const;

export function isAllowedSatuPersenUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.endsWith("satupersen.net")) {
      return false;
    }
    const pathname = parsed.pathname.toLowerCase();
    if (SATUPERSEN_DISALLOWED_PATHS.some((prefix) => pathname.startsWith(prefix))) {
      return false;
    }
    // Sesuai aturan `Disallow: /*/daftar` pada robots.txt
    if (/^\/[^/]+\/daftar(\/|$)/.test(pathname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export interface SatuPersenService {
  id: string;
  name: string;
  url: string;
  categories: ArticleCategory[];
  description: string;
  suggestedAnchors: string[];
}

/**
 * Katalog URL layanan resmi Satu Persen yang terverifikasi dari sitemap.xml
 * (Audit Langkah 1). Digunakan sebagai allowlist internal link yang valid.
 */
export const SATUPERSEN_SERVICES: readonly SatuPersenService[] = [
  {
    id: "konseling",
    name: "Konseling Psikolog Satu Persen",
    url: "https://satupersen.net/layanan/konsultasi/konseling",
    categories: ["kesehatan_mental"],
    description:
      "Sesi konsultasi 1-on-1 bersama psikolog profesional berlisensi untuk masalah kesehatan mental yang lebih mendalam.",
    suggestedAnchors: [
      "layanan konseling bersama psikolog Satu Persen",
      "sesi konseling psikolog di Satu Persen",
    ],
  },
  {
    id: "psikotes-gratis",
    name: "Psikotes Online Gratis Satu Persen",
    url: "https://satupersen.net/psikotes-online-gratis",
    categories: ["kesehatan_mental", "pengembangan_diri"],
    description:
      "Berbagai tes refleksi diri dan kesehatan mental online gratis untuk mengenali kondisi diri secara awal (bukan diagnosis klinis).",
    suggestedAnchors: [
      "psikotes online gratis Satu Persen",
      "tes refleksi diri online di Satu Persen",
    ],
  },
  {
    id: "online-mentoring",
    name: "Online Mentoring / Life Coaching Satu Persen",
    url: "https://satupersen.net/layanan/konsultasi/online-mentoring",
    categories: ["pengembangan_diri", "kesehatan_mental"],
    description:
      "Pendampingan 1-on-1 bersama mentor terlatih untuk pengembangan diri, karier, manajemen waktu, dan pengambilan keputusan hidup.",
    suggestedAnchors: [
      "layanan online mentoring Satu Persen",
      "sesi mentoring pengembangan diri dan karier di Satu Persen",
    ],
  },
  {
    id: "kelas-online",
    name: "Kelas Online Satu Persen",
    url: "https://satupersen.net/kelas-online",
    categories: ["pengembangan_diri"],
    description:
      "Kelas dan pelatihan daring terstruktur seputar keterampilan hidup, produktivitas, dan kesiapan karier.",
    suggestedAnchors: [
      "kelas online pengembangan diri Satu Persen",
      "katalog kelas online Satu Persen",
    ],
  },
  {
    id: "psikotes-premium",
    name: "Psikotes Online Premium Satu Persen",
    url: "https://satupersen.net/psikotes-online-premium",
    categories: ["pengembangan_diri"],
    description:
      "Asesmen kepribadian, minat bakat, dan kesiapan karier dengan laporan analisis mendalam.",
    suggestedAnchors: [
      "psikotes online premium Satu Persen",
      "asesmen minat dan karier Satu Persen",
    ],
  },
  {
    id: "in-house-training",
    name: "In-House Training Satu Persen",
    url: "https://satupersen.net/in-house-training",
    categories: ["perusahaan"],
    description:
      "Program pelatihan karyawan kustom berbasis psikologi dan Training Needs Analysis (TNA) untuk organisasi dan perusahaan.",
    suggestedAnchors: [
      "program In-House Training Satu Persen",
      "layanan pelatihan karyawan Satu Persen",
    ],
  },
  {
    id: "konseling-karyawan",
    name: "Konseling Karyawan (EAP) Satu Persen",
    url: "https://satupersen.net/konseling-karyawan",
    categories: ["perusahaan", "kesehatan_mental"],
    description:
      "Employee Assistance Program (EAP) berupa akses konseling psikolog dan dukungan kesehatan mental untuk karyawan perusahaan.",
    suggestedAnchors: [
      "layanan Konseling Karyawan (EAP) Satu Persen",
      "program kesejahteraan mental karyawan Satu Persen",
    ],
  },
  {
    id: "psikotes-perusahaan",
    name: "Psikotes Perusahaan Satu Persen",
    url: "https://satupersen.net/psikotes-perusahaan",
    categories: ["perusahaan"],
    description:
      "Asesmen dan psikotes tervalidasi psikolog untuk rekrutmen, pemetaan talenta, dan pengukuran stres kerja karyawan.",
    suggestedAnchors: [
      "layanan Psikotes Perusahaan Satu Persen",
      "asesmen rekrutmen dan pemetaan tim Satu Persen",
    ],
  },
  {
    id: "speaking-engagement",
    name: "Speaking Engagement Satu Persen",
    url: "https://satupersen.net/speaking-engagement",
    categories: ["perusahaan"],
    description:
      "Narasumber, psikolog, dan praktisi Satu Persen untuk seminar, webinar, atau acara internal perusahaan.",
    suggestedAnchors: [
      "layanan Speaking Engagement Satu Persen",
      "program seminar dan narasumber Satu Persen",
    ],
  },
] as const;

export const SATUPERSEN_EDITORIAL = {
  defaultAuthorName: "Tim Editorial Automasi Satu Persen (Demo)",
  /**
   * Teks wajib sesuai spesifikasi tugas: jangan mengarang nama psikolog.
   */
  mandatoryReviewerPlaceholder: "[Menunggu peninjau dari Satu Persen]",
  /**
   * Teks disclaimer krisis aktual dari blog Satu Persen (Audit Langkah 1).
   */
  crisisDisclaimerTitle: "Disclaimer Kesehatan Mental & Layanan Krisis",
  crisisDisclaimerText:
    "Artikel ini bersifat edukatif dan bukan pengganti diagnosis maupun penanganan medis/psikologis profesional. Kalau kamu sedang mengalami krisis psikologis yang mengancam hidupmu, layanan ini tidak direkomendasikan. Segera hubungi 119 lalu tekan 8 (Healing119, Kemenkes RI), gratis 24 jam, atau datangi IGD rumah sakit terdekat.",
} as const;

/**
 * Pola kata kunci topik berisiko tinggi yang WAJIB ditahan oleh Safety Gate
 * untuk ditinjau manusia (automasi tidak boleh menuliskannya sendiri).
 */
export const HIGH_RISK_TOPIC_PATTERNS: readonly RegExp[] = [
  /\bbunuh\s*diri\b/i,
  /\bsuicid(e|al)\b/i,
  /\bmenyakiti\s*diri\b/i,
  /\bmelukai\s*diri\b/i,
  /\bself[\s-]?harm\b/i,
  /\bself[\s-]?injury\b/i,
  /\bmengakhiri\s*hidup\b/i,
  /\bingin\s*mati\b/i,
  /\boverdosis\s*(sengaja|obat)\b/i,
  /\bcutting\s*(tangan|lengan|diri)\b/i,
];

/**
 * Pola frasa terlarang dalam artikel kesehatan mental
 * (larangan mendiagnosis pembaca atau menjanjikan kesembuhan).
 */
export const FORBIDDEN_CLINICAL_PATTERNS: readonly {
  pattern: RegExp;
  reason: string;
}[] = [
  {
    pattern: /\b(pasti\s+sembuh|dijamin\s+sembuh|sembuh\s+total\s+dalam)\b/i,
    reason: "Menjanjikan kesembuhan secara pasti/mutlak",
  },
  {
    pattern: /\b(kamu\s+pasti\s+mengalami\s+gangguan|berarti\s+kamu\s+menderita\s+(depresi|skizofrenia|bipolar|ptsd|ocd))\b/i,
    reason: "Mendiagnosis pembaca secara langsung",
  },
  {
    pattern: /\b(mengobati\s+secara\s+permanen|menyembuhkan\s+100%)\b/i,
    reason: "Klaim penyembuhan permanen/100% yang tidak etis",
  },
];

/**
 * Prefiks tag operasional internal (temuan Audit Langkah 1 di Contoh 1)
 * yang tidak boleh bocor ke metadata publik atau JSON-LD.
 */
export const FORBIDDEN_INTERNAL_TAG_PREFIXES = [
  "blog-studio",
  "studio-cluster",
  "internal-",
  "draft-",
] as const;

export function getServicesForCategory(
  category: ArticleCategory
): SatuPersenService[] {
  return SATUPERSEN_SERVICES.filter((service) =>
    service.categories.includes(category)
  );
}

export function isVerifiedSatuPersenServiceUrl(url: string): boolean {
  const normalized = url.replace(/\/+$/, "");
  return (
    SATUPERSEN_SERVICES.some(
      (service) => service.url.replace(/\/+$/, "") === normalized
    ) ||
    normalized === SATUPERSEN_SITE.url ||
    normalized === SATUPERSEN_SITE.blogUrl
  );
}
