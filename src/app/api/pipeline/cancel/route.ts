import { NextResponse } from "next/server";
import { z } from "zod";
import { extractDemoPassword, verifyDemoPassword } from "@/lib/auth/demo-guard";
import { getSupabaseAdmin } from "@/lib/db/client";
import { getRunById, updateRun } from "@/lib/db/runs";

export const dynamic = "force-dynamic";

const cancelSchema = z.object({
  runId: z.string().uuid(),
  password: z.string().optional(),
});

/**
 * POST /api/pipeline/cancel
 * Dipanggil otomatis via `navigator.sendBeacon` saat pengguna memaksa reload (F5),
 * menutup tab, atau meninggalkan situs di tengah proses manual "Jalankan Sekarang".
 * Hanya membatalkan run manual yang masih berstatus `running` dan mengembalikan
 * topiknya ke status `queued` agar tidak pernah terkunci.
 */
export async function POST(req: Request) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload pembatalan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = cancelSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Parameter runId tidak valid." },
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
    const run = await getRunById(parsed.data.runId);
    if (!run || run.trigger_type !== "manual" || run.status !== "running") {
      return NextResponse.json({ ok: true, cancelled: false });
    }

    const nowIso = new Date().toISOString();
    const errMsg = `Proses dihentikan di Tahap ${Math.max(1, run.current_step)} karena halaman dimuat ulang atau tab ditutup sebelum selesai. Topik dikembalikan ke antrean.`;

    await updateRun(run.id, {
      status: "failed",
      error_message: errMsg,
      finished_at: nowIso,
    });

    if (run.topic_id) {
      const supabase = getSupabaseAdmin();
      await supabase
        .from("topic_queue")
        .update({ status: "queued" })
        .eq("id", run.topic_id)
        .eq("status", "processing");
    }

    return NextResponse.json({ ok: true, cancelled: true });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal membatalkan proses berjalan.",
      },
      { status: 500 }
    );
  }
}
