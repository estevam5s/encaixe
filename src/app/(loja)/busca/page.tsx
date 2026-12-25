import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer, Lupa } from "@/components/loja/chrome";
import { ExtCard } from "@/components/loja/card";
import { Menu } from "@/components/loja/menu";
import { listPublic, categoryCounts, catLabel, type Ordem } from "@/lib/catalog";
export const metadata: Metadata = { title: "Buscar extensões", description: "Procure entre as extensões do VS Code de Estevam Souza por nome, categoria ou número de instalações.", alternates: { canonical: "/busca" } };
export const dynamic = "force-dynamic";
const ORDENS: { v: Ordem; l: string }[] = [{ v: "instalacoes", l: "Instalações" }, { v: "nota", l: "Nota" }, { v: "nome", l: "Nome" }, { v: "recentes", l: "Data de publicação" }, { v: "atualizadas", l: "Data de atualização" }, { v: "tendencia", l: "Em alta" }];

export default async function Busca({ searchParams }: { searchParams: Promise<{ q?: string; categoria?: string; ordem?: string }> }) {
  const sp = await searchParams;
  const busca = String(sp.q || "").slice(0, 80).trim(), categoria = sp.categoria ? String(sp.categoria).slice(0, 60) : undefined;
  const ordem = ORDENS.find((o) => o.v === sp.ordem) ?? ORDENS[0];
  const [items, cats] = await Promise.all([listPublic({ busca, categoria, ordem: ordem.v }), categoryCounts()]);
  const link = (o: Record<string, string | undefined>) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries({ q: busca || undefined, categoria, ordem: ordem.v, ...o })) if (v) u.set(k, v); return `/busca?${u}`; };
  return (
    <>
      <Header atual="busca" />
      <main className="min-h-[60vh] bg-[#F0F0F0]"><div className="mx-auto max-w-[1192px] px-4 pb-[48px] pt-[30px]">
        <form action="/busca" className="flex h-[36px] max-w-[582px] border border-[#D0D0D0] bg-white shadow-[0_2px_4px_rgba(0,0,0,.1)]" role="search">
          {categoria && <input type="hidden" name="categoria" value={categoria} />}<input type="hidden" name="ordem" value={ordem.v} />
          <label htmlFor="q" className="sr-only">Buscar</label><input id="q" name="q" defaultValue={busca} placeholder="Buscar extensões do Visual Studio Code" className="min-w-0 flex-1 px-[12px] text-[16px] outline-none placeholder:text-[#666]" />
          {busca && <Link href={link({ q: undefined })} aria-label="Limpar a busca" className="grid w-[32px] place-items-center"><svg viewBox="0 0 12 12" className="size-[12px]" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" /></svg></Link>}
          <button className="grid w-[36px] place-items-center bg-acc text-white" aria-label="Buscar"><Lupa /></button>
        </form>
        <div className="mb-[15px] mt-[34px] flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <h1 className="text-[20px] text-[#5C5C5C]">{items.length} {items.length === 1 ? "resultado" : "resultados"}</h1>
          <div className="flex flex-wrap gap-x-[34px] gap-y-2 text-[14px]">
            <Menu rotulo="Mostrando:" valor={categoria ? catLabel(categoria) : "Todas as categorias"} itens={[{ l: "Todas as categorias", href: link({ categoria: undefined }), on: !categoria }, ...cats.map((c) => ({ l: `${catLabel(c.category)} (${c.n})`, href: link({ categoria: c.category }), on: categoria === c.category }))]} />
            <Menu rotulo="Ordenar por:" valor={ordem.l} itens={ORDENS.map((o) => ({ l: o.l, href: link({ ordem: o.v }), on: o.v === ordem.v }))} />
          </div>
        </div>
        {items.length ? <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-[14px] gap-y-[16px] min-[1160px]:grid-cols-6">{items.map((e) => <li key={e.id}><ExtCard e={e} desc /></li>)}</ul>
          : <div className="py-16 text-center"><p className="text-[20px] font-light">Sua busca {busca && <>por “{busca}” </>}não encontrou nenhuma extensão.</p><Link href="/busca" className="mt-3 inline-block text-[14px] text-[#1163F0] hover:underline">Ver todas as extensões</Link></div>}
      </div></main>
      <Footer />
    </>
  );
}
