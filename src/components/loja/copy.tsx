"use client";
import { useState } from "react";
import { Copy, Check } from "lucide-react";

export function CopyLine({ text, dark = false }: { text: string; dark?: boolean }) {
  const [ok, setOk] = useState(false);
  return (
    <div className={`flex items-center gap-2 border px-3 py-2 font-mono text-[13px] ${dark ? "border-white/10 bg-[#0F1720] text-[#E6EDF3]" : "border-[#DDD] bg-[#FAFAFA]"}`}>
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap">{text}</code>
      <button type="button" aria-label="Copiar" className="shrink-0 opacity-70 hover:opacity-100"
        onClick={() => { navigator.clipboard.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1400); }); }}>
        {ok ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}
