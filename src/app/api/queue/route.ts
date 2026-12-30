import { NextResponse } from "next/server";
import { z } from "zod";
import {
  extractDemoPassword,
  verifyDemoPassword,
} from "@/lib/auth/demo-guard";
import {
  getServicesForCategory,
  isVerifiedSatuPersenServiceUrl,
} from "@/lib/config/satupersen";
import { createTopic, listTopics } from "@/lib/db/topics";

export const dynamic = "force-dynamic";

const createTopicSchema = z.object({
  title: z.string().min(15, "Judul topik minimal 15 karakter.").max(120),
  primary_keyword: z.string().min(3, "Keyword utama minimal 3 karakter.").max(80),
  search_intent: z
    .string()
    .min(10, "Search intent minimal 10 karakter.")
    .max(300),
  category: z.enum(["kesehatan_mental", "pengembangan_diri", "perusahaan"]),
  reason_selected: z
    .string()
    .min(15, "Alasan pemilihan topik minimal 15 karakter.")
    .max(500),
  target_service_url: z.string().url().optional(),
  priority: z.coerce.number().int().min(1).max(100).optional(),
  password: z.string().optional(),
});

/**
 * GET /api/queue
 * Menampilkan seluruh antrean topik beserta alasan pemilihan dan statusnya.
 */
export async function GET() {
  try {
    const topics = await listTopics();
    return NextResponse.json({
      ok: true,
      count: topics.length,
      topics,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal memuat antrean topik.",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/queue
 * Menambahkan kandidat topik baru ke antrean (diproteksi password demo).
 */
export async function POST(req: Request) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Body request harus berupa JSON valid." },
      { status: 400 }
    );
  }

  const parsed = createTopicSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Data topik baru tidak valid.",
        details: parsed.error.issues.map((i) => i.message),
      },
      { status: 400 }
    );
  }

  const password = extractDemoPassword(req, parsed.data.password);
  const auth = verifyDemoPassword(password);
  if (!auth.valid) {
    return NextResponse.json(
      { ok: false, error: auth.message ?? "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const fallbackService = getServicesForCategory(parsed.data.category)[0];
    const targetServiceUrl =
      parsed.data.target_service_url &&
      isVerifiedSatuPersenServiceUrl(parsed.data.target_service_url)
        ? parsed.data.target_service_url
        : (fallbackService?.url ??
          "https://satupersen.net/layanan/konsultasi/konseling");

    const topic = await createTopic({
      title: parsed.data.title.trim(),
      primary_keyword: parsed.data.primary_keyword.trim(),
      search_intent: parsed.data.search_intent.trim(),
      category: parsed.data.category,
      reason_selected: parsed.data.reason_selected.trim(),
      target_service_url: targetServiceUrl,
      priority: parsed.data.priority ?? 20,
    });

    return NextResponse.json(
      { ok: true, topic },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal menambahkan topik ke antrean.",
      },
      { status: 500 }
    );
  }
}
