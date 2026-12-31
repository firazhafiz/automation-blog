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
      <div className="flex flex-wrap items-center justify-between gap-3 py-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex cursor-pointer items-center gap-2.5 text-left focus:outline-none"
        >
          <Code2 className="h-4 w-4 text-[#111318]" />
          <span className="text-sm font-bold text-[#111318]">
            Data Terstruktur Artikel (JSON-LD)
          </span>
          <span className="badge-soft-green px-2.5 py-0.5 text-[11px] font-semibold">
            Siap Digunakan
          </span>
        </button>

        <div className="flex items-center gap-3">
          {expanded && (
            <button
              type="button"
              onClick={handleCopy}
              className="btn-ghost cursor-pointer text-xs text-[#525866] hover:text-[#111318]"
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
            className="btn-ghost cursor-pointer text-xs text-[#525866] hover:text-[#111318]"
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
