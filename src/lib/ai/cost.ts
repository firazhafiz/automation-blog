import { getPricingEnv } from "@/lib/config/env";
import {
  calculateUsageCost,
  type CostBreakdown,
} from "@/lib/config/pricing";
import type { TokenUsageAccumulator } from "@/lib/pipeline/types";

interface GeminiUsageMetadataLike {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
}

/**
 * Mengekstrak pemakaian token dari respons Gemini API.
 * Pada Gemini 2.5, thinking tokens termasuk dalam tagihan output tokens,
 * sehingga dijumlahkan secara transparan agar estimasi biaya akurat.
 */
export function extractTokenUsage(
  usageMetadata?: GeminiUsageMetadataLike | null,
  groundingQueries = 0
): TokenUsageAccumulator {
  const inputTokens = usageMetadata?.promptTokenCount ?? 0;
  const outputTokens =
    (usageMetadata?.candidatesTokenCount ?? 0) +
    (usageMetadata?.thoughtsTokenCount ?? 0);

  return {
    inputTokens,
    outputTokens,
    groundingQueries,
  };
}

/**
 * Menghitung estimasi biaya USD dan IDR menggunakan kurs USD_TO_IDR_RATE dari env.
 */
export function computeRunCost(
  usage: TokenUsageAccumulator,
  model = "gemini-3.5-flash-lite"
): CostBreakdown {
  const { usdToIdrRate } = getPricingEnv();
  return calculateUsageCost(usage, model, usdToIdrRate);
}
