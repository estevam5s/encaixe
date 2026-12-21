import Link from "next/link";
import { ArrowRightCircle, Search } from "lucide-react";
import { Header, Footer } from "@/components/loja/chrome";
import { ExtCard } from "@/components/loja/card";
import { Carousel } from "@/components/loja/carousel";
import { listPublic, categoryCounts, totals, catLabel, type Ext } from "@/lib/catalog";
import { compact } from "@/lib/format";

export const dynamic = "force-dynamic";

function Section({ title, href, items }: { title: string; href?: string; items: Ext[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-12" aria-labelledby={`s-${title}`}>
      <div className="mb-3 flex items-end justify-between">
        <h2 id={`s-${title}`} className="text-[26px] font-normal">{title}</h2>
        {href && <Link href={href} className="flex items-center gap-2 text-[19px] text-[#0B54C4] hover:underline">Ver mais <ArrowRightCircle className="size-5" strokeWidth={1.5} /></Link>}
      </div>
      <Carousel label={title}>{items.map((e) => <div role="listitem" key={e.id} className="snap-start"><ExtCard e={e} /></div>)}</Carousel>
    </section>
  );
}

export default async function Home() {
  const [destaque, populares, recentes, tendencia, cats, t] = await Promise.all([
    listPublic({ destaque: true, limite: 12, ordem: "instalacoes" }),
    listPublic({ ordem: "instalacoes", limite: 12 }),
    listPublic({ ordem: "recentes", limite: 12 }),
    listPublic({ ordem: "tendencia", limite: 12 }),
    categoryCounts(),
    totals(),
  ]);
  const featured = destaque.length >= 3 ? destaque : populares.slice(0, 6);
  return (
    <>
      <Header atual="inicio" />
      <main className="bg-[#F0F0F0]">
        <div className="mx-auto max-w-[1160px] px-4 pb-6">
          <h1 className="pt-16 text-center text-[clamp(28px,4.4vw,48px)] font-light leading-tight tracking-[-0.01em] max-sm:pt-10">Extensões para o Visual Studio Code</h1>
          <form action="/busca" className="mx-auto mt-7 flex h-[52px] max-w-[790px] border border-[#DADADA] bg-white focus-within:border-[#8A8A8A]" role="search">
            <label htmlFor="q" className="sr-only">Buscar extensões</label>
            <input id="q" name="q" placeholder="Buscar extensões para o VS Code" className="min-w-0 flex-1 bg-transparent px-4 text-[19px] font-light outline-none placeholder:text-[#6B6B6B]" />
            <button className="grid w-[52px] place-items-center bg-[#FF5A36] text-white hover:bg-[#D93A17]" aria-label="Buscar"><Search className="size-6" strokeWidth={1.8} /></button>
          </form>
          <p className="mt-3 text-center text-[14px] text-[#6B6B6B]">{t?.n ?? 0} extensões, {compact(t?.installs)} instalações somadas no Marketplace</p>

          <Section title="Em destaque" items={featured} />
          <Section title="Mais instaladas" href="/busca?ordem=instalacoes" items={populares} />
          <Section title="Adicionadas recentemente" href="/busca?ordem=recentes" items={recentes} />
          <Section title="Em alta nesta semana" href="/busca?ordem=tendencia" items={tendencia} />

          {cats.length > 0 && (
            <section className="mt-14" aria-labelledby="cats">
              <h2 id="cats" className="mb-4 text-[26px] font-normal">Filtrar por categoria</h2>
              <ul className="grid grid-cols-2 gap-[18px] sm:grid-cols-3 lg:grid-cols-6">
                {cats.map((c) => (
                  <li key={c.category}>
                    <Link href={`/busca?categoria=${encodeURIComponent(c.category)}`} className="flex h-[52px] items-center justify-center gap-2 bg-[#E3E3E3] px-3 text-center text-[17px] transition-colors hover:bg-[#D2D2D2]">
                      {catLabel(c.category)} <span className="text-[13px] text-[#6B6B6B]">{c.n}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
