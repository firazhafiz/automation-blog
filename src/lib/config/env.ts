import { z } from "zod";

function assertServerOnly() {
  if (typeof window !== "undefined") {
    throw new Error(
      "src/lib/config/env.ts hanya boleh diakses di sisi server (API routes, Server Components, atau CLI scripts)."
    );
  }
}

const supabaseEnvSchema = z.object({
  supabaseUrl: z
    .string({ required_error: "SUPABASE_URL wajib diisi di environment." })
    .url("SUPABASE_URL harus berupa URL valid (contoh: https://xxx.supabase.co)."),
  supabaseServiceRoleKey: z
    .string({ required_error: "SUPABASE_SERVICE_ROLE_KEY wajib diisi di environment." })
    .min(20, "SUPABASE_SERVICE_ROLE_KEY tidak valid atau terlalu pendek."),
});

const geminiEnvSchema = z.object({
  geminiApiKey: z
    .string({ required_error: "GEMINI_API_KEY wajib diisi di environment." })
    .min(10, "GEMINI_API_KEY tidak valid atau terlalu pendek."),
  geminiModel: z.string().min(1).default("gemini-3.5-flash-lite"),
});

const demoGuardEnvSchema = z.object({
  demoRunPassword: z
    .string({ required_error: "DEMO_RUN_PASSWORD wajib diisi di environment." })
    .min(4, "DEMO_RUN_PASSWORD minimal 4 karakter untuk melindungi kuota API."),
  demoDailyRunLimit: z.coerce
    .number()
    .int()
    .min(1, "DEMO_DAILY_RUN_LIMIT minimal 1.")
    .max(50, "DEMO_DAILY_RUN_LIMIT maksimal 50.")
    .default(5),
});

const pricingEnvSchema = z.object({
  usdToIdrRate: z.coerce
    .number()
    .positive("USD_TO_IDR_RATE harus angka positif.")
    .default(16000),
});

function formatZodError(scope: string, error: z.ZodError): Error {
  const details = error.issues
    .map((issue) => `- ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  return new Error(`Konfigurasi environment [${scope}] belum lengkap/valid:\n${details}`);
}

export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>;
export type GeminiEnv = z.infer<typeof geminiEnvSchema>;
export type DemoGuardEnv = z.infer<typeof demoGuardEnvSchema>;
export type PricingEnv = z.infer<typeof pricingEnvSchema>;

export function getSupabaseEnv(): SupabaseEnv {
  assertServerOnly();
  const parsed = supabaseEnvSchema.safeParse({
    supabaseUrl: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });

  if (!parsed.success) {
    throw formatZodError("Supabase", parsed.error);
  }
  return parsed.data;
}

export function getGeminiEnv(): GeminiEnv {
  assertServerOnly();
  const parsed = geminiEnvSchema.safeParse({
    geminiApiKey: process.env.GEMINI_API_KEY,
    geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  });

  if (!parsed.success) {
    throw formatZodError("Gemini", parsed.error);
  }
  return parsed.data;
}

export function getDemoGuardEnv(): DemoGuardEnv {
  assertServerOnly();
  const parsed = demoGuardEnvSchema.safeParse({
    demoRunPassword: process.env.DEMO_RUN_PASSWORD,
    demoDailyRunLimit: process.env.DEMO_DAILY_RUN_LIMIT ?? 5,
  });

  if (!parsed.success) {
    throw formatZodError("DemoGuard", parsed.error);
  }
  return parsed.data;
}

export function getPricingEnv(): PricingEnv {
  assertServerOnly();
  const parsed = pricingEnvSchema.safeParse({
    usdToIdrRate: process.env.USD_TO_IDR_RATE ?? 16000,
  });

  if (!parsed.success) {
    throw formatZodError("Pricing", parsed.error);
  }
  return parsed.data;
}

/**
 * Mengembalikan status kesiapan environment tanpa pernah membocorkan nilai secret.
 */
export function getEnvHealth() {
  assertServerOnly();
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  return {
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.length >= 10),
    hasSupabaseConfig: Boolean(
      supabaseUrl &&
        process.env.SUPABASE_SERVICE_ROLE_KEY &&
        process.env.SUPABASE_SERVICE_ROLE_KEY.length >= 20
    ),
    hasDemoPassword: Boolean(
      process.env.DEMO_RUN_PASSWORD && process.env.DEMO_RUN_PASSWORD.length >= 4
    ),
    geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    demoDailyRunLimit: Number(process.env.DEMO_DAILY_RUN_LIMIT || 5),
    usdToIdrRate: Number(process.env.USD_TO_IDR_RATE || 16000),
  };
}
