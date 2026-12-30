import { timingSafeEqual } from "node:crypto";
import { getDemoGuardEnv } from "@/lib/config/env";
import {
  getDailyDemoUsage,
  getTodayWibDateString,
  incrementDailyDemoUsage,
} from "@/lib/db/rate-limit";

const GLOBAL_DEMO_KEY = "global_demo";

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export interface PasswordVerificationResult {
  valid: boolean;
  message?: string;
}

/**
 * Memverifikasi password akses tombol "Jalankan sekarang" secara constant-time
 * agar kuota Gemini API tidak dipakai sembarangan oleh publik.
 */
export function verifyDemoPassword(
  providedPassword?: string | null
): PasswordVerificationResult {
  const { demoRunPassword } = getDemoGuardEnv();
  const candidate = (providedPassword ?? "").trim();

  if (!candidate) {
    return {
      valid: false,
      message: "Password akses demo wajib diisi untuk menjalankan automasi.",
    };
  }

  if (!constantTimeEquals(candidate, demoRunPassword)) {
    return {
      valid: false,
      message: "Password akses demo tidak sesuai.",
    };
  }

  return { valid: true };
}

export interface DemoQuotaStatus {
  dateWib: string;
  used: number;
  limit: number;
  remaining: number;
  allowed: boolean;
}

/**
 * Membaca sisa kuota pemakaian harian tombol "Jalankan sekarang" (basis WIB).
 */
export async function getDemoQuotaStatus(): Promise<DemoQuotaStatus> {
  const { demoDailyRunLimit } = getDemoGuardEnv();
  const dateWib = getTodayWibDateString();
  const used = await getDailyDemoUsage(GLOBAL_DEMO_KEY, dateWib);
  const remaining = Math.max(0, demoDailyRunLimit - used);

  return {
    dateWib,
    used,
    limit: demoDailyRunLimit,
    remaining,
    allowed: used < demoDailyRunLimit,
  };
}

/**
 * Mencatat 1 pemakaian kuota harian (hanya dipanggil saat memulai run baru di Step 1,
 * bukan di setiap sub-langkah 2..6 agar 1 artikel = 1 kuota).
 */
export async function consumeDemoQuota(): Promise<DemoQuotaStatus> {
  const { demoDailyRunLimit } = getDemoGuardEnv();
  const dateWib = getTodayWibDateString();
  const used = await incrementDailyDemoUsage(GLOBAL_DEMO_KEY, dateWib);
  const remaining = Math.max(0, demoDailyRunLimit - used);

  return {
    dateWib,
    used,
    limit: demoDailyRunLimit,
    remaining,
    allowed: used < demoDailyRunLimit,
  };
}

/**
 * Mengekstrak password dari header `x-demo-password` atau properti body `password`.
 */
export function extractDemoPassword(
  req: Request,
  bodyPassword?: string | null
): string | null {
  const headerVal = req.headers.get("x-demo-password");
  if (headerVal && headerVal.trim()) {
    return headerVal.trim();
  }
  if (typeof bodyPassword === "string" && bodyPassword.trim()) {
    return bodyPassword.trim();
  }
  return null;
}
