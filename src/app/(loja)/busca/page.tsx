import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Header, Footer } from "@/components/loja/chrome";
import { ExtCard } from "@/components/loja/card";
import { listPublic, categoryCounts, catLabel, type Ordem } from "@/lib/catalog";

export const metadata: Metadata = { title: "Catálogo" };
export const dynamic = "force-dynamic";

const ORDENS: { v: Ordem; l: string }[] = [
  { v: "instalacoes", l: "Instalações" }, { v: "recentes", l: "Mais recentes" }, { v: "tendencia", l: "Em alta" }, { v: "nota", l: "Nota" }, { v: "nome", l: "Nome" },
];

export default async function Busca({ searchParams }: { searchParams: Promise<{ q?: string; categoria?: string; ordem?: string }> }) {
  const sp = await searchParams;
  const busca = (sp.q || "").slice(0, 80).trim();
  const categoria = sp.categoria?.slice(0, 60);
  const ordem = (ORDENS.find((o) => o.v === sp.ordem)?.v ?? "instalacoes") as Ordem;
  const [items, cats] = await Promise.all([listPublic({ busca, categoria, ordem }), categoryCounts()]);
  const link = (o: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const m = { q: busca || undefined, categoria, ordem, ...o };
    for (const [k, v] of Object.entries(m)) if (v) u.set(k, v);
    return `/busca?${u}`;
  };
  return (
    <>
      <Header atual="busca" />
      <main className="bg-[#F0F0F0]">
        <div className="mx-auto max-w-[1160px] px-4 pb-6 pt-8">
          <form action="/busca" className="flex h-[46px] max-w-[640px] border border-[#DADADA] bg-white focus-within:border-[#8A8A8A]" role="search">
            {categoria && <input type="hidden" name="categoria" value={categoria} />}
            <input type="hidden" name="ordem" value={ordem} />
            <label htmlFor="q" className="sr-only">Buscar</label>
            <input id="q" name="q" defaultValue={busca} placeholder="Buscar extensões" className="min-w-0 flex-1 px-4 text-[17px] font-light outline-none" />
            <button className="grid w-[46px] place-items-center bg-[#FF5A36] text-white hover:bg-[#D93A17]" aria-label="Buscar"><Search className="size-5" /></button>
          </form>

          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
            <aside aria-label="Filtros" className="text-[15px]">
              <h2 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-[#6B6B6B]">Categoria</h2>
              <ul className="lj-noscroll flex gap-1 overflow-x-auto lg:block lg:space-y-0.5">
                <li><Link href={link({ categoria: undefined })} className={`block whitespace-nowrap px-3 py-1.5 ${!categoria ? "bg-white font-semibold shadow-sm" : "hover:bg-white/60"}`}>Todas</Link></li>
                {cats.map((c) => (
                  <li key={c.category}><Link href={link({ categoria: c.category })} className={`flex justify-between gap-3 whitespace-nowrap px-3 py-1.5 ${categoria === c.category ? "bg-white font-semibold shadow-sm" : "hover:bg-white/60"}`}>{catLabel(c.category)}<span className="text-[#6B6B6B]">{c.n}</span></Link></li>
                ))}
              </ul>
            </aside>
            <section aria-label="Resultados">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[15px]">
                  <b>{items.length}</b> {items.length === 1 ? "extensão" : "extensões"}
                  {busca && <> para <b>“{busca}”</b></>}{categoria && <> em <b>{catLabel(categoria)}</b></>}
                </p>
                <nav className="flex flex-wrap items-center gap-1 text-[14px]" aria-label="Ordenar por">
                  <span className="mr-1 text-[#6B6B6B]">Ordenar:</span>
                  {ORDENS.map((o) => <Link key={o.v} href={link({ ordem: o.v })} aria-current={o.v === ordem ? "true" : undefined} className={`px-2.5 py-1 ${o.v === ordem ? "bg-black text-white" : "hover:bg-white"}`}>{o.l}</Link>)}
                </nav>
              </div>
              {items.length ? (
                <ul className="grid grid-cols-1 gap-[18px] min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                  {items.map((e) => <li key={e.id}><ExtCard e={e} /></li>)}
                </ul>
              ) : (
                <div className="bg-white px-6 py-14 text-center">
                  <p className="text-[19px] font-light">Nenhuma extensão encontrada.</p>
                  <Link href="/busca" className="mt-3 inline-block text-[#0B54C4] underline">Ver o catálogo inteiro</Link>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
