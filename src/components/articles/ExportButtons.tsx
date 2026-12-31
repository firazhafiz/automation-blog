import { Download, FileCode2, FileText } from "lucide-react";

interface ExportButtonsProps {
  slug: string;
}

export function ExportButtons({ slug }: ExportButtonsProps) {
  const encodedSlug = encodeURIComponent(slug);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={`/api/articles/${encodedSlug}/export?format=html`}
        download
        className="btn-pill-dark px-5 py-2.5 text-xs sm:text-sm"
      >
        <FileCode2 className="h-4 w-4" />
        <span>Unduh HTML</span>
        <Download className="h-3.5 w-3.5 opacity-80" />
      </a>

      <a
        href={`/api/articles/${encodedSlug}/export?format=markdown`}
        download
        className="btn-ghost px-3 py-2 text-xs text-[#111318] underline underline-offset-4 sm:text-sm"
      >
        <FileText className="h-4 w-4" />
        <span>Unduh Markdown (.md)</span>
      </a>
    </div>
  );
}
