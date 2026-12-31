import { generateJsonWithGemini } from "@/lib/ai/gemini";
import {
  CATEGORY_META,
  FORBIDDEN_INTERNAL_TAG_PREFIXES,
  getServicesForCategory,
  isVerifiedSatuPersenServiceUrl,
  SATUPERSEN_SERVICES,
} from "@/lib/config/satupersen";
import type { TopicQueueRow } from "@/lib/db/types";
import {
  articleDraftSchema,
  mergeTokenUsage,
  type ArticleDraft,
  type PipelineState,
  type ResearchBundle,
  type RunContext,
  type StepExecutionResult,
  type TokenUsageAccumulator,
} from "./types";

function cleanAiPunctuation(text: string): string {
  return text
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/,\s*,/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

const OPENING_STYLE_DIRECTIVES = [
  "Mulai paragraf pembuka dengan POTONGAN SITUASI KONKRET SEHARI-HARI di Indonesia (misalnya momen spesifik di meja kerja, menjelang rapat, atau malam hari) yang langsung terasa dekat dengan pembaca, TANPA kalimat tanya retoris seperti 'Pernahkah kamu...'.",
  "Mulai paragraf pembuka dengan TEMUAN ATAU ANGKA NYATA dari salah satu sumber riset terverifikasi di bawah, lalu hubungkan secara halus ke situasi yang sering dialami pembaca.",
  "Mulai paragraf pembuka dengan KONTRAS ANGGAPAN UMUM VS KENYATAAN (meluruskan kesalahpahaman populer seputar topik ini dengan nada tenang, jernih, dan tidak menggurui).",
  "Mulai paragraf pembuka dengan PENGAMATAN POLA KECIL yang sering luput disadari di lingkungan kerja atau keseharian, lalu bawa pembaca melihat akar persoalannya secara bertahap.",
] as const;

function pickOpeningStyleDirective(topic: TopicQueueRow): string {
  const seed = `${topic.title}:${topic.category}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return OPENING_STYLE_DIRECTIVES[hash % OPENING_STYLE_DIRECTIVES.length];
}

function sanitizeSlug(raw: string, fallbackKeyword: string): string {
  const base = (raw || fallbackKeyword)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const parts = base.split("-").filter(Boolean).slice(0, 7);
  return parts.join("-").slice(0, 58).replace(/-$/, "");
}

function sanitizeDraftPostGeneration(
  draft: ArticleDraft,
  topic: TopicQueueRow,
  research: ResearchBundle
): ArticleDraft {
  const verifiedUrlSet = new Set(research.sources.map((s) => s.url));
  let validCitedUrls = draft.citedReferenceUrls.filter((url) =>
    verifiedUrlSet.has(url)
  );
  if (validCitedUrls.length < 2) {
    validCitedUrls = research.sources.map((s) => s.url);
  }

  // Filter internal links agar 100% hanya menuju katalog URL resmi Satu Persen
  const validInternalLinks = draft.internalLinks.filter(
    (link) =>
      isVerifiedSatuPersenServiceUrl(link.url) &&
      !link.anchorText.startsWith("http")
  );
  const categoryServices = getServicesForCategory(topic.category);
  const fallbackService =
    SATUPERSEN_SERVICES.find((s) => s.url === topic.target_service_url) ??
    categoryServices[0] ??
    SATUPERSEN_SERVICES[0];

  if (validInternalLinks.length === 0 && fallbackService) {
    validInternalLinks.push({
      anchorText: fallbackService.suggestedAnchors[0] ?? fallbackService.name,
      url: fallbackService.url,
      serviceName: fallbackService.name,
    });
  }

  // Pastikan tidak ada tag operasional internal yang bocor
  const cleanKeywords = draft.keywords
    .map((k) => k.trim().toLowerCase())
    .filter(
      (k) =>
        k.length >= 2 &&
        !FORBIDDEN_INTERNAL_TAG_PREFIXES.some((prefix) => k.startsWith(prefix))
    );
  if (!cleanKeywords.includes(topic.primary_keyword.toLowerCase())) {
    cleanKeywords.unshift(topic.primary_keyword.toLowerCase());
  }

  const cleanTitle = cleanAiPunctuation(draft.title);

  return {
    ...draft,
    title: cleanTitle,
    // Pastikan <title> SERP selalu sinkron 100% dengan H1 halaman
    metaTitle: cleanTitle,
    metaDescription: cleanAiPunctuation(draft.metaDescription),
    slug: sanitizeSlug(draft.slug, topic.primary_keyword),
    primaryKeyword: topic.primary_keyword.trim(),
    keywords: [...new Set(cleanKeywords)].slice(0, 6),
    directAnswer: cleanAiPunctuation(draft.directAnswer),
    keyTakeaways: draft.keyTakeaways.map((item) => cleanAiPunctuation(item)),
    sections: draft.sections.map((sec) => ({
      ...sec,
      heading: cleanAiPunctuation(sec.heading),
      paragraphs: sec.paragraphs.map((p) => cleanAiPunctuation(p)),
      bullets: sec.bullets?.map((b) => cleanAiPunctuation(b)),
    })),
    faq: draft.faq.map((item) => ({
      question: cleanAiPunctuation(item.question),
      answer: cleanAiPunctuation(item.answer),
    })),
    internalLinks: validInternalLinks.slice(0, 4),
    citedReferenceUrls: [...new Set(validCitedUrls)],
    heroImageAlt: cleanAiPunctuation(draft.heroImageAlt),
    heroImageCaption: cleanAiPunctuation(draft.heroImageCaption),
    uniqueAngleSummary: cleanAiPunctuation(draft.uniqueAngleSummary),
  };
}

export interface GenerateArticleDraftParams {
  topic: TopicQueueRow;
  research: ResearchBundle;
  revisionFeedback?: string[];
  previousDraft?: ArticleDraft;
}

/**
 * Menghasilkan (atau merevisi) draf artikel blog terstruktur lengkap
 * sesuai standar SEO, AEO, GEO, gaya bahasa Satu Persen, dan etika kesehatan mental.
 */
export async function generateArticleDraft(
  params: GenerateArticleDraftParams
): Promise<{
  draft: ArticleDraft;
  usage: TokenUsageAccumulator;
}> {
  const { topic, research, revisionFeedback, previousDraft } = params;
  const catMeta = CATEGORY_META[topic.category];
  const services = getServicesForCategory(topic.category);

  const verifiedSourcesBlock = research.sources
    .map(
      (s, idx) =>
        `[${idx + 1}] Judul: ${s.title}\n    Penerbit/Penulis: ${s.publisher}\n    URL: ${s.url}\n    Temuan Abstrak: ${s.excerpt}`
    )
    .join("\n\n");

  const servicesBlock = services
    .map(
      (s) =>
        `- ${s.name} | URL: ${s.url} | Deskripsi: ${s.description} | Contoh anchor text: "${s.suggestedAnchors[0]}"`
    )
    .join("\n");

  const mentalHealthRules =
    topic.category === "kesehatan_mental"
      ? `
ATURAN KETAT TOPIK KESEHATAN MENTAL (WAJIB 100%):
1. DILARANG mendiagnosis pembaca (misal jangan tulis "kamu pasti mengalami gangguan X" atau "berarti kamu menderita depresi").
2. DILARANG menjanjikan kesembuhan pasti/total/instan.
3. Setiap klaim psikologi/medis HARUS merujuk secara jujur ke sumber terverifikasi di bawah (sebut nama penulis/jurnal dan tahunnya secara natural dalam paragraf).
4. DILARANG mengarang kutipan, statistik, studi, atau nama psikolog fiktif.
5. Gunakan bahasa empatik yang menormalisasi pencarian bantuan profesional tanpa memaksa.`
      : "";

  const revisionBlock =
    revisionFeedback && revisionFeedback.length > 0 && previousDraft
      ? `
======================================================================
MODE PERBAIKAN OTOMATIS (REVISI DRAF SEBELUMNYA)
Perbaiki SEMUA poin berikut dari draf sebelumnya tanpa menurunkan kualitas isi:
${revisionFeedback.map((item, i) => `${i + 1}. ${item}`).join("\n")}

Ringkasan draf sebelumnya yang perlu diperbaiki:
- Title sebelumnya: "${previousDraft.title}"
- Direct Answer sebelumnya (${previousDraft.directAnswer.split(/\s+/).length} kata): "${previousDraft.directAnswer}"
- Meta description sebelumnya (${previousDraft.metaDescription.length} karakter): "${previousDraft.metaDescription}"
======================================================================`
      : "";

  const openingDirective = pickOpeningStyleDirective(topic);

  const systemInstruction = `Kamu adalah Senior Editorial Writer & Spesialis SEO/AEO/GEO untuk blog Satu Persen (Indonesian Life School).
Tulisanmu harus terasa ditulis oleh jurnalis/editor manusia di Indonesia yang hangat, jernih, praktis, dan berbasis bukti, BUKAN tulisan AI yang seragam atau penuh template.
Gaya bahasa kategori ${catMeta.label}: ${catMeta.toneGuidance}

ATURAN WAJIB ANTI-KLISE & SUARA MANUSIAWI (BERLAKU DI SELURUH BAGIAN ARTIKEL):
1. DILARANG memakai pembuka atau frasa klise AI seperti: "Pernahkah kamu...", "Bayangkan jika...", "Di era modern/digital saat ini...", "Dalam kehidupan sehari-hari...", "Dalam dunia kerja yang serba cepat...", "Penting untuk diingat bahwa...", "Perlu diketahui bahwa...", "Tidak dapat dipungkiri bahwa...", "Oleh karena itu, sangat penting...", "Hal ini menunjukkan bahwa...", "Sebagai kesimpulan...", "Kesimpulannya...", "Pada akhirnya...", atau "Secara keseluruhan...".
2. DILARANG memakai tanda em dash (\u2014). Gunakan koma, titik, atau tanda kurung secara wajar.
3. GAYA PEMBUKA KHUSUS ARTIKEL INI: ${openingDirective}
4. VARIASI RITME & STRUKTUR:
   - Campurkan kalimat pendek yang langsung mengena dengan kalimat penjelas yang mengalir agar ritme baca alami (jangan semua paragraf sama panjangnya).
   - Gunakan contoh situasi nyata yang dekat dengan keseharian di Indonesia (pekerja kantoran, mahasiswa, atau tim HR lokal), bukan terjemahan kaku.
   - Jangan memaksakan daftar bullet di setiap bagian: gunakan "bullets" HANYA di 1 sampai 2 bagian yang memang paling cocok berupa daftar langkah/indikator, sisanya tulis dalam paragraf mengalir.
   - Pada "keyTakeaways" dan "bullets", hindari pola kaku yang selalu memakai format "Label Tebal: penjelasan panjang" di setiap poin.
   - Penutup bagian terakhir harus membumi dan reflektif (ajak pembaca mulai dari 1 langkah kecil yang realistis), bukan merangkum ulang secara robotik.
5. FAQ ALAMI (TIDAK TERASA TEMPLATE AI):
   - Tulis pertanyaan FAQ seperti pertanyaan konkret yang sungguh-sungguh dicari orang Indonesia di Google (soal durasi, perbedaan konsep, kendala umum, atau langkah awal yang realistis), jangan mengulang subjudul H2.
   - Variasikan cara membuka setiap jawaban FAQ (langsung ke inti, perbandingan singkat, atau contoh konkret). Jangan memulai semua jawaban dengan pola seragam seperti "Ya, ..." atau mengulang kalimat pertanyaannya.
${mentalHealthRules}`;

  const prompt = `Tulis satu artikel blog siap terbit dalam Bahasa Indonesia yang terstruktur rapi (JSON) untuk topik berikut:
- Judul target: ${topic.title}
- Keyword utama: ${topic.primary_keyword}
- Search intent: ${topic.search_intent}
- Kategori: ${catMeta.label} (${topic.category})
- Alasan topik dipilih: ${topic.reason_selected}

CATATAN RISET TERVERIFIKASI (100% dari sumber HTTP 200 di bawah):
${research.researchNotes}

DAFTAR SUMBER TERVERIFIKASI HTTP 200 (HANYA boleh mengutip dari daftar ini — JANGAN mengarang URL atau studi lain!):
${verifiedSourcesBlock}

KATALOG LAYANAN RESMI SATU PERSEN (untuk internalLinks — WAJIB pilih 2 link relevan dengan anchor text deskriptif, JANGAN pakai URL mentah sebagai anchor text):
${servicesBlock}
${revisionBlock}

STANDAR WAJIB YANG AKAN DIAUDIT OTOMATIS:
1. SEO:
   - "title" dan "metaTitle" HARUS 100% IDENTIK, panjang 45–60 karakter, mengandung keyword utama secara alami.
   - "metaDescription": 125–155 karakter, ringkas, jelas, mengandung keyword utama.
   - "slug": pendek dan bersih (3–6 kata kebab-case, maks 55 karakter).
   - "keywords": 4–6 keyword pencarian nyata Bahasa Indonesia (JANGAN pakai tag internal seperti blog-studio-*).
   - "internalLinks": 2 tautan dari katalog layanan di atas dengan anchorText deskriptif (dan sisipkan penyebutan layanan secara natural di dalam salah satu paragraf bagian akhir).
   - "heroImageAlt": deskripsi visual gambar ilustrasi yang relevan & mengandung konteks topik (40–130 karakter).
2. AEO (Answer Engine Optimization):
   - "directAnswer": WAJIB TEPAT 45–55 KATA (batas keras 40–60 kata!). Langsung menjawab pertanyaan inti pembaca dengan definisi/jawaban konkret di kalimat pertama. Hitung jumlah katanya dengan teliti!
   - "sections": 5–7 bagian isi yang mendalam (total artikel ±900–1.300 kata). Minimal 3 heading H2 (level: 2) HARUS berbentuk pertanyaan nyata yang dicari orang dan diakhiri tanda tanya ("?"). DILARANG ada dua heading yang sama atau mirip!
   - "faq": 4–5 pertanyaan yang sering dicari orang (People Also Ask) dengan jawaban lugas 35–65 kata.
3. GEO (Generative Engine Optimization):
   - "keyTakeaways": 4 poin inti padat & actionable yang mudah dikutip AI.
   - "citedReferenceUrls": salin PERSIS minimal 2 URL dari DAFTAR SUMBER TERVERIFIKASI di atas yang kamu sitasi di dalam teks.
   - Cantumkan definisi jelas, contoh situasi nyata di Indonesia, serta langkah konkret yang memberi sudut pandang unik (jelaskan ringkas di "uniqueAngleSummary").
   - Dalam paragraf, sebutkan temuan dari sumber terverifikasi (nama penulis/jurnal dan tahun persis sesuai daftar, tanpa mengarang angka yang tidak ada di abstrak).

Kembalikan HANYA 1 objek JSON valid dengan struktur persis:
{
  "title": "string (45-60 karakter)",
  "metaTitle": "string (persis sama dengan title)",
  "metaDescription": "string (125-155 karakter)",
  "slug": "string (kebab-case pendek)",
  "primaryKeyword": "${topic.primary_keyword}",
  "searchIntent": "string",
  "keywords": ["kw1", "kw2", "kw3", "kw4"],
  "directAnswer": "string (TEPAT 45-55 kata, langsung menjawab inti)",
  "keyTakeaways": ["poin 1", "poin 2", "poin 3", "poin 4"],
  "sections": [
    {
      "heading": "Heading pertanyaan atau subtopik?",
      "level": 2,
      "paragraphs": ["Paragraf 1...", "Paragraf 2..."],
      "bullets": ["Opsional poin praktis 1", "Opsional poin praktis 2"]
    }
  ],
  "faq": [
    { "question": "Pertanyaan 1?", "answer": "Jawaban lugas 35-65 kata." }
  ],
  "internalLinks": [
    { "anchorText": "anchor deskriptif", "url": "https://satupersen.net/...", "serviceName": "Nama Layanan" }
  ],
  "citedReferenceUrls": ["https://..."],
  "heroImageAlt": "Deskripsi alt text gambar utama",
  "heroImageCaption": "Caption singkat gambar utama",
  "uniqueAngleSummary": "Penjelasan 1-2 kalimat tentang sudut pandang unik/nilai tambah artikel ini dibanding artikel generik lain"
}`;

  const res = await generateJsonWithGemini({
    label: revisionFeedback ? "step4-revise-article" : "step4-write-article",
    systemInstruction,
    prompt,
    schema: articleDraftSchema,
    temperature: revisionFeedback ? 0.3 : 0.55,
    maxOutputTokens: 8192,
  });

  const cleanDraft = sanitizeDraftPostGeneration(res.data, topic, research);

  return {
    draft: cleanDraft,
    usage: res.usage,
  };
}

export async function runStep4Write(
  _ctx: RunContext,
  prevState: PipelineState
): Promise<StepExecutionResult> {
  const stepStart = Date.now();
  const topic = prevState.topic;
  const research = prevState.research;

  if (!topic) {
    throw new Error("Step 4 memerlukan topik dari Step 1, tetapi state.topic kosong.");
  }
  if (!research || research.sources.length < 2) {
    throw new Error(
      "Step 4 memerlukan minimal 2 sumber terverifikasi dari Step 3."
    );
  }

  const { draft, usage: stepUsage } = await generateArticleDraft({
    topic,
    research,
  });
  const usage = mergeTokenUsage(prevState.usage, stepUsage);

  const directAnswerWords = draft.directAnswer
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    step: 4,
    name: "Tulis Artikel (SEO, AEO, GEO)",
    status: "success",
    message: `Draf artikel "${draft.title}" berhasil ditulis (${draft.sections.length} bagian, ${draft.faq.length} FAQ, direct answer ${directAnswerWords} kata, ${draft.citedReferenceUrls.length} referensi terverifikasi).`,
    durationMs: Date.now() - stepStart,
    shouldStop: false,
    state: {
      ...prevState,
      draft,
      usage,
    },
    meta: {
      title: draft.title,
      slug: draft.slug,
      directAnswerWords,
      sectionsCount: draft.sections.length,
      faqCount: draft.faq.length,
      citedSourcesCount: draft.citedReferenceUrls.length,
    },
  };
}
