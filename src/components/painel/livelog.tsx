"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "./ui";

export function LiveLog({ id, initial }: { id: number; initial: { status: string; log: string } }) {
  const [j, setJ] = useState(initial);
  const ref = useRef<HTMLPreElement>(null);
  const router = useRouter();
  useEffect(() => { setJ(initial); }, [id, initial]);
  useEffect(() => {
    if (["publicada", "falhou", "cancelada"].includes(j.status)) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/painel/api/trabalhos/${id}`, { cache: "no-store" });
      if (r.ok) { const d = await r.json(); setJ(d); if (d.status === "publicada" || d.status === "falhou" || d.status === "cancelada") router.refresh(); }
    }, 1800);
    return () => clearTimeout(t);
  }, [j, id, router]);
  useEffect(() => { ref.current?.scrollTo({ top: 1e6 }); }, [j.log]);
  return (
    <div className="grid gap-3">
      <Badge k={j.status} />
      <pre ref={ref} className="cb-scroll max-h-[460px] min-h-[160px] overflow-auto whitespace-pre-wrap rounded-[14px] bg-[#0f171c] p-4 font-mono text-[12px] leading-relaxed text-[#d9e4ea]">{j.log || "aguardando a fila..."}</pre>
    </div>
  );
}
