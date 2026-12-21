import Link from "next/link";
import { Download, BadgeCheck } from "lucide-react";
import type { Ext } from "@/lib/catalog";
import { compact } from "@/lib/format";

export function Stars({ r, className = "" }: { r: number | string | null; className?: string }) {
  const v = Math.max(0, Math.min(5, Number(r ?? 0)));
  return <span className={`lj-stars ${className}`} style={{ ["--r" as string]: v }} role="img" aria-label={r == null ? "Sem avaliações" : `Nota ${v.toFixed(1).replace(".", ",")} de 5`} />;
}

export function ExtIcon({ e, size = 96, className = "" }: { e: Pick<Ext, "publisher" | "name" | "display_name">; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/i/${e.publisher}.${e.name}/icone`} alt="" width={size} height={size} className={`object-contain ${className}`} style={{ width: size, height: size }} loading="lazy" />;
}

export function ExtCard({ e }: { e: Ext }) {
  return (
    <Link href={`/itens/${e.publisher}.${e.name}`} className="lj-card flex h-[268px] w-full min-w-0 flex-col px-[15px] pb-3 pt-5" aria-label={`${e.display_name}, de Estevam Souza`}>
      <div className="flex justify-center"><ExtIcon e={e} /></div>
      <h3 className="mt-[22px] truncate text-center text-[19px] font-semibold leading-tight" title={e.display_name}>{e.display_name}</h3>
      <div className="mt-2.5 flex items-start justify-between gap-2 text-[14px]">
        <div className="min-w-0">
          <p className="truncate text-[#6B6B6B]">Estevam Souza</p>
          <p className="flex min-w-0 items-center gap-1 text-[#1F5F8B]"><span className="truncate">{e.publisher}</span> <BadgeCheck className="size-[15px] shrink-0 fill-[#1F5F8B] text-white" aria-label="Publisher verificado no Marketplace" /></p>
        </div>
        {e.mk_installs != null && <span className="flex shrink-0 items-center gap-1 text-[#6B6B6B]" title={`${Number(e.mk_installs).toLocaleString("pt-BR")} instalações`}><Download className="size-4" strokeWidth={1.6} />{compact(e.mk_installs)}</span>}
      </div>
      <div className="mt-auto flex items-center justify-between">
        <Stars r={e.mk_rating} />
        <span className="text-[13px] font-bold tracking-wide text-[#2F7D32]">GRÁTIS</span>
      </div>
    </Link>
  );
}
