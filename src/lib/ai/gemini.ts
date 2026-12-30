import { GoogleGenAI } from "@google/genai";
import type { ZodType, ZodTypeDef } from "zod";
import { getGeminiEnv } from "@/lib/config/env";
import type { TokenUsageAccumulator } from "@/lib/pipeline/types";
import { extractTokenUsage } from "./cost";

let cachedClient: GoogleGenAI | null = null;
let cachedModel = "gemini-3.5-flash-lite";

function getGeminiClient(): { client: GoogleGenAI; model: string } {
  if (typeof window !== "undefined") {
    throw new Error("src/lib/ai/gemini.ts hanya boleh dipakai di sisi server.");
  }

  if (!cachedClient) {
    const { geminiApiKey, geminiModel } = getGeminiEnv();
    const useVertexAi = process.env.GEMINI_USE_VERTEXAI === "true";

    cachedClient = useVertexAi
      ? new GoogleGenAI({ vertexai: true, apiKey: geminiApiKey })
      : new GoogleGenAI({ apiKey: geminiApiKey });
    cachedModel = geminiModel;
  }

  return { client: cachedClient, model: cachedModel };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    /\b(429|500|502|503|504)\b/.test(msg) ||
    /RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|fetch failed|ECONNRESET|ETIMEDOUT/i.test(
      msg
    )
  );
}

async function withRetry<T>(
  operation: () => Promise<T>,
  label: string,
  maxRetries = 3,
  baseDelayMs = 1500
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt >= maxRetries || !isRetryableError(err)) {
        break;
      }
      const delay = baseDelayMs * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 400);
      console.warn(
        `[gemini:${label}] Percobaan ${attempt}/${maxRetries} gagal sementara, ulangi dalam ${delay}ms...`
      );
      await sleep(delay);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(`Gemini error (${label}): ${String(lastError)}`);
}

function extractCleanJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export interface GenerateJsonParams<T> {
  label: string;
  systemInstruction: string;
  prompt: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface GenerateJsonResponse<T> {
  data: T;
  usage: TokenUsageAccumulator;
  model: string;
}

/**
 * Memanggil Gemini dalam mode JSON terstruktur dan memvalidasi hasilnya
 * dengan Zod schema. Jika JSON terpotong atau gagal schema, akan retry otomatis.
 */
export async function generateJsonWithGemini<T>(
  params: GenerateJsonParams<T>
): Promise<GenerateJsonResponse<T>> {
  const { client, model } = getGeminiClient();

  let totalUsage: TokenUsageAccumulator = {
    inputTokens: 0,
    outputTokens: 0,
    groundingQueries: 0,
  };

  let lastValidationError = "";
  const maxSchemaAttempts = 2;

  for (let attempt = 1; attempt <= maxSchemaAttempts; attempt++) {
    const promptWithFeedback =
      attempt === 1
        ? params.prompt
        : `${params.prompt}\n\nPERBAIKAN FORMAT WAJIB: Respons sebelumnya gagal validasi JSON/schema dengan error berikut:\n${lastValidationError}\nKembalikan HANYA objek JSON valid yang 100% sesuai schema tanpa teks tambahan.`;

    const response = await withRetry(
      () =>
        client.models.generateContent({
          model,
          contents: promptWithFeedback,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: "application/json",
            temperature: params.temperature ?? 0.35,
            maxOutputTokens: params.maxOutputTokens ?? 8192,
          },
        }),
      `${params.label}#${attempt}`
    );

    const stepUsage = extractTokenUsage(response.usageMetadata, 0);
    totalUsage = {
      inputTokens: totalUsage.inputTokens + stepUsage.inputTokens,
      outputTokens: totalUsage.outputTokens + stepUsage.outputTokens,
      groundingQueries: totalUsage.groundingQueries + stepUsage.groundingQueries,
    };

    const rawText = response.text ?? "";
    try {
      const cleaned = extractCleanJsonString(rawText);
      const parsedJson = JSON.parse(cleaned);
      const validated = params.schema.safeParse(parsedJson);
      if (validated.success) {
        return {
          data: validated.data,
          usage: totalUsage,
          model,
        };
      }
      lastValidationError = validated.error.issues
        .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
        .join("; ");
    } catch (parseErr) {
      lastValidationError =
        parseErr instanceof Error ? parseErr.message : String(parseErr);
    }
  }

  throw new Error(
    `Respons JSON Gemini (${params.label}) gagal validasi setelah ${maxSchemaAttempts} percobaan: ${lastValidationError}`
  );
}

export interface GroundedSourceChunk {
  uri: string;
  title: string;
}

export interface GroundedResearchResponse {
  text: string;
  chunks: GroundedSourceChunk[];
  webSearchQueries: string[];
  usage: TokenUsageAccumulator;
  model: string;
}

/**
 * Memanggil Gemini dengan Google Search Grounding aktif untuk menemukan
 * sumber faktual dan tautan web nyata (bukan halusinasi LLM).
 */
export async function researchWithGoogleSearch(params: {
  label: string;
  systemInstruction: string;
  prompt: string;
  temperature?: number;
}): Promise<GroundedResearchResponse> {
  const { client, model } = getGeminiClient();

  const response = await withRetry(
    () =>
      client.models.generateContent({
        model,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          tools: [{ googleSearch: {} }],
          temperature: params.temperature ?? 0.2,
          maxOutputTokens: 4096,
        },
      }),
    params.label
  );

  const candidate = response.candidates?.[0];
  const grounding = candidate?.groundingMetadata;

  const chunks: GroundedSourceChunk[] = [];
  for (const chunk of grounding?.groundingChunks ?? []) {
    const uri = chunk.web?.uri?.trim();
    const title = chunk.web?.title?.trim() ?? "";
    if (uri) {
      chunks.push({ uri, title });
    }
  }

  const webSearchQueries = (grounding?.webSearchQueries ?? []).filter(
    (q): q is string => Boolean(q && q.trim())
  );
  const groundingCount = Math.max(
    webSearchQueries.length > 0 ? 1 : 0,
    chunks.length > 0 ? 1 : 0
  );

  return {
    text: response.text ?? "",
    chunks,
    webSearchQueries,
    usage: extractTokenUsage(response.usageMetadata, groundingCount),
    model,
  };
}
