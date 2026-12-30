import { ShieldCheck } from "lucide-react";

export function DemoBanner() {
  return (
    <div className="border-b border-[#ece7b4] bg-[#fef9c3] text-[#111318]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-1.5 text-xs font-medium sm:px-6">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#111318] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#facc15] uppercase">
          <ShieldCheck className="h-3 w-3" />
          Mode Demo
        </span>
        <span className="text-[#272a30]">
          Pratinjau Automasi Blog Satu Persen • Tidak diterbitkan ke{" "}
          <span className="font-semibold">satupersen.net</span> • Dilindungi{" "}
          <code className="rounded bg-black/5 px-1 py-0.5 font-mono text-[11px]">
            noindex
          </code>
        </span>
      </div>
    </div>
  );
}
