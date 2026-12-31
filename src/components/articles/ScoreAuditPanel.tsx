"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  XCircle,
} from "lucide-react";
import type { AuditDetails, AuditScoreDetail } from "@/lib/db/types";

interface ScoreAuditPanelProps {
  seoScore: number;
  aeoScore: number;
  geoScore: number;
  auditDetails: AuditDetails;
  revisionCount: number;
}

interface ScoreCardConfig {
  key: "seo" | "aeo" | "geo";
  code: string;
  subtitle: string;
  score: number;
  detail: AuditScoreDetail;
}

function sanitizeDisplayText(text: string): string {
  return text.replace(/\s*\u2014\s*/g, " · ");
}

function getScoreBadgeClass(score: number): string {
  if (score >= 85) return "badge-soft-green";
  if (score >= 70) return "badge-neutral";
  return "badge-soft-coral";
}

function getScoreLabel(score: number): string {
  if (score >= 90) return "Sangat Baik";
  if (score >= 80) return "Baik";
  if (score >= 70) return "Cukup";
  return "Perlu Perbaikan";
}

export function ScoreAuditPanel({
  seoScore,
  aeoScore,
  geoScore,
  auditDetails,
  revisionCount,
}: ScoreAuditPanelProps) {
  const checks = auditDetails?.deterministicChecks ?? [];
  const passedChecks = checks.filter((c) => c.passed).length;
  const hasFailedChecks = passedChecks < checks.length;
  const [showChecklist, setShowChecklist] = useState(hasFailedChecks);

  const avgScore = Math.round((seoScore + aeoScore + geoScore) / 3);

  const scoreCards: ScoreCardConfig[] = [
    {
      key: "seo",
      code: "SEO",
      subtitle: "Mudah ditemukan di Google",
      score: seoScore,
      detail: auditDetails?.seo ?? {
        score: seoScore,
        summary: "Penilaian struktur pencarian dan kata kunci artikel.",
        strengths: [],
        improvements: [],
      },
    },
    {
      key: "aeo",
      code: "AEO",
      subtitle: "Jelas untuk jawaban langsung",
      score: aeoScore,
      detail: auditDetails?.aeo ?? {
        score: aeoScore,
        summary: "Penilaian kejelasan jawaban singkat dan bagian FAQ.",
        strengths: [],
        improvements: [],
      },
    },
    {
      key: "geo",
      code: "GEO",
      subtitle: "Layak dikutip AI & kredibel",
      score: geoScore,
      detail: auditDetails?.geo ?? {
        score: geoScore,
        summary: "Penilaian kredibilitas sumber rujukan dan kedalaman isi.",
        strengths: [],
        improvements: [],
      },
    },
  ];

  return (
    <section
      id="penilaian-kualitas"
      aria-label="Penilaian Kualitas Artikel"
      className="scroll-mt-24 space-y-6"
    >
      {/* Ringkasan Rata-Rata & Status Revisi */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#dde1ea] py-4">
        <div className="flex items-center gap-3">
          <div>
            <p className="text-xs font-semibold text-[#525866]">
              Nilai Kualitas Rata-Rata
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#111318] tabular-nums">
                {avgScore}/100
              </span>
              <span
                className={`px-2.5 py-0.5 text-[11px] font-semibold ${getScoreBadgeClass(avgScore)}`}
              >
                {getScoreLabel(avgScore)}
              </span>
            </div>
          </div>
        </div>

        <div className="text-xs text-[#525866]">
          {revisionCount === 0 ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#166534]">
              <CheckCircle2 className="h-4 w-4" />
              Lulus pada pemeriksaan pertama
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#111318]">
              <AlertCircle className="h-4 w-4" />
              Diperbaiki otomatis {revisionCount} kali sebelum disimpan
            </span>
          )}
        </div>
      </div>

      {/* 3 Kartu Nilai SEO, AEO, GEO dengan Alasan Lengkap */}
      <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
        {scoreCards.map((card) => (
          <div
            key={card.key}
            className="snappy-card flex flex-col justify-between p-4 sm:p-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-[#111318]">
                    {card.code}
                  </p>
                  <p className="text-[11px] text-[#525866]">{card.subtitle}</p>
                </div>
                <span className="text-3xl font-extrabold tracking-tight text-[#111318] tabular-nums">
                  {card.score}
                </span>
              </div>

              {/* Progress bar tajam */}
              <div className="mt-3 h-1.5 w-full bg-[#e8ebf2]">
                <div
                  className={`h-full ${
                    card.score >= 80 ? "bg-[#111318]" : "bg-[#b91c1c]"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, card.score))}%` }}
                />
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#374151]">
                {sanitizeDisplayText(card.detail.summary)}
              </p>

              {/* Kelebihan */}
              {card.detail.strengths.length > 0 && (
                <div className="mt-4 border-t border-[#f0f2f6] pt-3">
                  <p className="text-[11px] font-bold tracking-wide text-[#166534] uppercase">
                    Kelebihan Utama
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {card.detail.strengths.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs leading-relaxed text-[#374151]"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803d]" />
                        <span>{sanitizeDisplayText(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Saran peningkatan (jika ada) */}
            {card.detail.improvements.length > 0 && (
              <div className="mt-4 border-t border-[#f0f2f6] pt-3">
                <p className="text-[11px] font-bold tracking-wide text-[#525866] uppercase">
                  Catatan Tambahan
                </p>
                <ul className="mt-1.5 space-y-1">
                  {card.detail.improvements.map((note, idx) => (
                    <li
                      key={idx}
                      className="text-xs leading-relaxed text-[#525866]"
                    >
                      • {sanitizeDisplayText(note)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Catatan Revisi Otomatis (bila ada) */}
      {auditDetails?.revisionNotes && auditDetails.revisionNotes.length > 0 && (
        <div className="border-l-4 border-[#facc15] bg-[#fefce8] p-4 text-xs text-[#374151]">
          <p className="font-bold text-[#111318]">
            Riwayat Perbaikan Otomatis
          </p>
          <ul className="mt-2 space-y-1">
            {auditDetails.revisionNotes.map((note, idx) => (
              <li key={idx}>• {sanitizeDisplayText(note)}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Daftar Pemeriksaan Otomatis (Collapsible agar tetap ringkas) */}
      {checks.length > 0 && (
        <div className="border-y border-[#dde1ea]">
          <button
            type="button"
            onClick={() => setShowChecklist((prev) => !prev)}
            aria-expanded={showChecklist}
            className="flex w-full cursor-pointer items-start justify-between gap-3 py-4 text-left focus:outline-none sm:items-center"
          >
            <div className="flex min-w-0 flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
              <span className="text-sm font-bold text-[#111318]">
                Daftar Pemeriksaan Standar Kualitas
              </span>
              <span
                className={`px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                  hasFailedChecks ? "badge-soft-coral" : "badge-soft-green"
                }`}
              >
                {passedChecks}/{checks.length} syarat terpenuhi
              </span>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap pt-0.5 text-xs font-semibold text-[#525866] sm:pt-0">
              <span>{showChecklist ? "Sembunyikan" : "Lihat rincian"}</span>
              {showChecklist ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </span>
          </button>

          {showChecklist && (
            <div className="divide-y divide-[#e8ebf2] border-t border-[#e8ebf2] pb-2">
              {checks.map((check) => (
                <div
                  key={check.id}
                  className="flex flex-col items-start justify-between gap-2 py-3 text-xs sm:flex-row sm:gap-4"
                >
                  <div className="flex items-start gap-2.5">
                    {check.passed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c]" />
                    )}
                    <div>
                      <p className="font-semibold text-[#111318]">
                        {sanitizeDisplayText(check.label)}
                      </p>
                      <p className="mt-0.5 text-[#525866]">
                        {sanitizeDisplayText(check.detail)}
                      </p>
                    </div>
                  </div>

                  <span className="badge-neutral shrink-0 px-2.5 py-0.5 text-[10px] font-bold">
                    {check.area}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
