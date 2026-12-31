import type { ArticleSection } from "@/lib/db/types";

export interface TocItem {
  id: string;
  label: string;
}

export function buildSectionAnchorId(heading: string, index: number): string {
  const base = heading
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 48);

  return `bagian-${index + 1}${base ? `-${base}` : ""}`;
}

export function buildArticleToc(
  sections: ArticleSection[],
  options?: { hasFaq?: boolean; hasReferences?: boolean; hasAuditPanel?: boolean }
): TocItem[] {
  const items: TocItem[] = [
    { id: "jawaban-singkat", label: "Jawaban Singkat" },
    { id: "poin-penting", label: "Poin Penting" },
  ];

  sections.forEach((sec, idx) => {
    if (sec.level === 2) {
      items.push({
        id: buildSectionAnchorId(sec.heading, idx),
        label: sec.heading,
      });
    }
  });

  if (options?.hasFaq !== false) {
    items.push({ id: "faq", label: "Pertanyaan Umum (FAQ)" });
  }
  if (options?.hasReferences !== false) {
    items.push({ id: "referensi", label: "Sumber Rujukan" });
  }
  if (options?.hasAuditPanel !== false) {
    items.push({ id: "penilaian-kualitas", label: "Penilaian Kualitas" });
  }

  return items;
}
