"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Code2, Copy } from "lucide-react";

interface JsonLdViewerProps {
  jsonLd: Record<string, unknown>;
}

export function JsonLdViewer({ jsonLd }: JsonLdViewerProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const formatted = JSON.stringify(jsonLd, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika browser membatasi clipboard
    }
  };

  return (
    <section
      aria-label="Data terstruktur artikel"
      className="border-b border-[#dde1ea] pb-4"
    >
      <div className="flex items-start justify-between gap-3 py-4 sm:items-center">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-1.5 text-left focus:outline-none sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5"
        >
          <span className="inline-flex items-center gap-2 text-sm font-bold text-[#111318]">
            <Code2 className="h-4 w-4 shrink-0 text-[#111318]" />
            <span>Data Terstruktur Artikel (JSON-LD)</span>
          </span>
          <span className="badge-soft-green px-2.5 py-0.5 text-[11px] font-semibold">
            Siap Digunakan
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-3 pt-0.5 sm:pt-0">
          {expanded && (
            <button
              type="button"
              onClick={handleCopy}
              className="btn-ghost cursor-pointer whitespace-nowrap text-xs text-[#525866] hover:text-[#111318]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#15803d]" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="btn-ghost cursor-pointer whitespace-nowrap text-xs text-[#525866] hover:text-[#111318]"
          >
            <span>{expanded ? "Tutup" : "Lihat cuplikan"}</span>
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 overflow-x-auto bg-[#111318] p-4 text-xs leading-relaxed text-[#e5e7eb]">
          <pre className="whitespace-pre-wrap break-words font-mono">
            <code>{formatted}</code>
          </pre>
        </div>
      )}
    </section>
  );
}
