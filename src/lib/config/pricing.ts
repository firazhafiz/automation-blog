export interface ModelPricing {
  model: string;
  /** Harga USD per 1.000.000 input tokens (Paid Tier standar) */
  inputPerMillionUsd: number;
  /** Harga USD per 1.000.000 output tokens termasuk thinking tokens (Paid Tier standar) */
  outputPerMillionUsd: number;
  /** Harga USD per 1.000 permintaan Google Search Grounding (Paid Tier setelah kuota gratis harian) */
  groundingPerThousandUsd: number;
  notes: string;
}

export const DEFAULT_USD_TO_IDR_RATE = 16000;

/**
 * Tabel tarif referensi resmi Gemini Developer API (Paid Tier) untuk estimasi
 * biaya produksi per artikel. Meski demo dapat berjalan di Free Tier, angka ini
 * dipakai agar proyeksi biaya skala produksi tetap transparan bagi tim Finance.
 */
export const GEMINI_PRICING_TABLE: Record<string, ModelPricing> = {
  "gemini-3.5-flash": {
    model: "gemini-3.5-flash",
    inputPerMillionUsd: 0.3,
    outputPerMillionUsd: 2.5,
    groundingPerThousandUsd: 35.0,
    notes: "Default pipeline: generasi terbaru, akurat untuk Bahasa Indonesia dan biaya efisien.",
  },
  "gemini-3.5-flash-lite": {
    model: "gemini-3.5-flash-lite",
    inputPerMillionUsd: 0.1,
    outputPerMillionUsd: 0.4,
    groundingPerThousandUsd: 35.0,
    notes: "Opsi ultra-hemat & cepat untuk klasifikasi/ekstraksi ringan.",
  },
  "gemini-2.5-flash": {
    model: "gemini-2.5-flash",
    inputPerMillionUsd: 0.3,
    outputPerMillionUsd: 2.5,
    groundingPerThousandUsd: 35.0,
    notes: "Referensi generasi sebelumnya.",
  },
  "gemini-2.5-flash-lite": {
    model: "gemini-2.5-flash-lite",
    inputPerMillionUsd: 0.1,
    outputPerMillionUsd: 0.4,
    groundingPerThousandUsd: 35.0,
    notes: "Opsi hemat generasi sebelumnya.",
  },
  "gemini-2.5-pro": {
    model: "gemini-2.5-pro",
    inputPerMillionUsd: 1.25,
    outputPerMillionUsd: 10.0,
    groundingPerThousandUsd: 35.0,
    notes: "Opsi penalaran mendalam (biaya lebih tinggi).",
  },
};

export function getModelPricing(model = "gemini-3.5-flash-lite"): ModelPricing {
  const normalized = model.trim().toLowerCase();
  if (GEMINI_PRICING_TABLE[normalized]) {
    return GEMINI_PRICING_TABLE[normalized];
  }
  // Fallback pencocokan prefiks untuk versi bertanggal (misal gemini-3.5-flash-lite-...)
  const matchedKey = Object.keys(GEMINI_PRICING_TABLE).find((key) =>
    normalized.startsWith(key)
  );
  return matchedKey
    ? GEMINI_PRICING_TABLE[matchedKey]
    : GEMINI_PRICING_TABLE["gemini-3.5-flash-lite"];
}

export interface TokenUsageInput {
  inputTokens: number;
  outputTokens: number;
  groundingQueries?: number;
}

export interface CostBreakdown {
  model: string;
  inputTokens: number;
  outputTokens: number;
  groundingQueries: number;
  inputCostUsd: number;
  outputCostUsd: number;
  groundingCostUsd: number;
  tokenOnlyCostUsd: number;
  totalCostUsd: number;
  tokenOnlyCostIdr: number;
  totalCostIdr: number;
  usdToIdrRate: number;
}

function roundUsd(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function calculateUsageCost(
  usage: TokenUsageInput,
  model = "gemini-3.5-flash-lite",
  usdToIdrRate = DEFAULT_USD_TO_IDR_RATE
): CostBreakdown {
  const pricing = getModelPricing(model);
  const inputTokens = Math.max(0, Math.floor(usage.inputTokens || 0));
  const outputTokens = Math.max(0, Math.floor(usage.outputTokens || 0));
  const groundingQueries = Math.max(0, Math.floor(usage.groundingQueries || 0));

  const inputCostUsd = roundUsd((inputTokens / 1_000_000) * pricing.inputPerMillionUsd);
  const outputCostUsd = roundUsd((outputTokens / 1_000_000) * pricing.outputPerMillionUsd);
  const groundingCostUsd = roundUsd(
    (groundingQueries / 1_000) * pricing.groundingPerThousandUsd
  );

  const tokenOnlyCostUsd = roundUsd(inputCostUsd + outputCostUsd);
  const totalCostUsd = roundUsd(tokenOnlyCostUsd + groundingCostUsd);

  return {
    model: pricing.model,
    inputTokens,
    outputTokens,
    groundingQueries,
    inputCostUsd,
    outputCostUsd,
    groundingCostUsd,
    tokenOnlyCostUsd,
    totalCostUsd,
    tokenOnlyCostIdr: Math.round(tokenOnlyCostUsd * usdToIdrRate),
    totalCostIdr: Math.round(totalCostUsd * usdToIdrRate),
    usdToIdrRate,
  };
}

export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "$0.0000";
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  return `$${amount.toFixed(3)}`;
}

export function formatIdr(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "Rp0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
