import Link from "next/link";
import type { Ext } from "@/lib/catalog";
import { compact } from "@/lib/format";

/** Seta de download do Marketplace: seta sobre uma bandeja. */
export function Baixar({ className = "size-[14px]" }: { className?: string }) {
  return <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true"><path d="M8 1v8.5M5 6.6l3 3 3-3M4 11H1.5v3.5h13V11H12" /></svg>;
}
const P = "M8 1.2l2 4.6 5 .45-3.8 3.3 1.15 4.9L8 11.85l-4.35 2.6 1.15-4.9L1 6.25l5-.45z";
export function Stars({ r, size = 13 }: { r: number | string | null; size?: number }) {
  const v = Math.max(0, Math.min(5, Number(r ?? 0)));
  return (
    <span className="inline-flex gap-[2px]" role="img" aria-label={r == null ? "Sem avaliações" : `Nota ${v.toFixed(1).replace(".", ",")} de 5`}>
      {[0, 1, 2, 3, 4].map((i) => { const f = v - i >= 0.75 ? 1 : v - i >= 0.25 ? 0.5 : 0; return (
        <svg key={i} viewBox="0 0 16 16" width={size} height={size} aria-hidden="true"><path d={P} fill="#C9C9C9" />{f > 0 && <path d={P} fill="#C1392B" style={f < 1 ? { clipPath: "inset(0 50% 0 0)" } : undefined} />}</svg>); })}
    </span>
  );
}
export function ExtIcon({ e, size = 72, className = "" }: { e: Pick<Ext, "publisher" | "name" | "display_name">; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/i/${e.publisher}.${e.name}/icone`} alt="" width={size} height={size} className={`object-contain ${className}`} style={{ width: size, height: size }} loading="lazy" />;
}
export function ExtCard({ e, desc = false }: { e: Ext; desc?: boolean }) {
  const longo = e.display_name.length > 18;
  return (
    <Link href={`/itens/${e.publisher}.${e.name}`} title={desc ? undefined : `${e.display_name}\n${e.short_description ?? ""}`} className={`lj-card w-full min-w-0 px-[11px] pb-[10px] pt-[15px] ${desc ? "h-[250px]" : "h-[200px]"}`} aria-label={`${e.display_name}, de Estevam Souza`}>
      <div className="flex justify-center"><ExtIcon e={e} /></div>
      <h3 className={`lj-fade mt-[14px] text-[16px] font-semibold leading-[22px] ${longo ? "is-long" : "text-center"}`}>{e.display_name}</h3>
      <div className="mt-[6px] flex items-center justify-between gap-1 text-[12px] leading-4 text-[#6B6B6B]">
        <span className="truncate">Estevam Souza</span>
        {Number(e.mk_installs ?? 0) > 0 && <span className="flex shrink-0 items-center gap-[3px]" title={`${Number(e.mk_installs).toLocaleString("pt-BR")} instalações`}><Baixar />{compact(e.mk_installs)}</span>}
      </div>
      {desc && <p className="mt-[24px] line-clamp-3 text-[12px] leading-4 text-[#6B6B6B]">{e.short_description}</p>}
      <div className="mt-auto flex items-center justify-between"><Stars r={e.mk_rating} /><span className="text-[12px] font-bold text-[#327E36]">GRÁTIS</span></div>
    </Link>
  );
}
