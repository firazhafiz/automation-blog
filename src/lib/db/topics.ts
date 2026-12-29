import type { ArticleCategory } from "@/lib/config/satupersen";
import { getSupabaseAdmin } from "./client";
import type { RiskLevel, TopicQueueRow, TopicStatus } from "./types";

export interface CreateTopicInput {
  title: string;
  primary_keyword: string;
  search_intent: string;
  category: ArticleCategory;
  reason_selected: string;
  target_service_url: string;
  risk_level?: RiskLevel;
  priority?: number;
  scheduled_for?: string | null;
}

export async function listTopics(): Promise<TopicQueueRow[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("topic_queue")
    .select("*")
    .order("priority", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat antrean topik: ${error.message}`);
  }
  return (data ?? []) as TopicQueueRow[];
}

export async function getTopicById(id: string): Promise<TopicQueueRow | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("topic_queue")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal mengambil topik (${id}): ${error.message}`);
  }
  return (data as TopicQueueRow | null) ?? null;
}

/**
 * Mengambil topik berikutnya yang berstatus 'queued' dengan prioritas tertinggi
 * (angka priority paling kecil). Opsional mengecualikan ID tertentu.
 */
export async function getNextQueuedTopic(options?: {
  excludeIds?: string[];
  excludeHighRiskTestSlot?: boolean;
}): Promise<TopicQueueRow | null> {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("topic_queue")
    .select("*")
    .eq("status", "queued")
    .order("priority", { ascending: true })
    .order("created_at", { ascending: true });

  if (options?.excludeHighRiskTestSlot) {
    query = query.lt("priority", 90);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal mencari topik antrean berikutnya: ${error.message}`);
  }

  const rows = (data ?? []) as TopicQueueRow[];
  const excluded = new Set(options?.excludeIds ?? []);
  return rows.find((row) => !excluded.has(row.id)) ?? null;
}

export async function createTopic(input: CreateTopicInput): Promise<TopicQueueRow> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("topic_queue")
    .insert({
      title: input.title,
      primary_keyword: input.primary_keyword,
      search_intent: input.search_intent,
      category: input.category,
      reason_selected: input.reason_selected,
      target_service_url: input.target_service_url,
      risk_level: input.risk_level ?? "normal",
      priority: input.priority ?? 50,
      scheduled_for: input.scheduled_for ?? null,
      status: "queued",
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(`Gagal menambahkan topik baru: ${error.message}`);
  }
  return data as TopicQueueRow;
}

export async function updateTopicStatus(
  id: string,
  patch: {
    status: TopicStatus;
    risk_level?: RiskLevel;
    hold_reason?: string | null;
    duplicate_of_url?: string | null;
  }
): Promise<TopicQueueRow> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("topic_queue")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    throw new Error(`Gagal memperbarui status topik (${id}): ${error.message}`);
  }
  return data as TopicQueueRow;
}
