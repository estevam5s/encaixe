import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer, Lupa } from "@/components/loja/chrome";
import { ExtCard } from "@/components/loja/card";
import { Carousel } from "@/components/loja/carousel";
import { listPublic, categoryCounts, catLabel, type Ext } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { alternates: { canonical: "/" } };
const ficha = {
  "@context": "https://schema.org", "@type": "WebSite", name: "Encaixe", url: "https://lojaextensoes.sysresearch.com.br", inLanguage: "pt-BR",
  potentialAction: { "@type": "SearchAction", target: "https://lojaextensoes.sysresearch.com.br/busca?q={q}", "query-input": "required name=q" },
};

function Section({ title, href, items }: { title: string; href?: string; items: Ext[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-[42px] first-of-type:mt-[24px]" aria-label={title}>
      <div className="mb-[13px] flex h-[28px] items-end justify-between"><h2 className="text-[20px] leading-[26px]">{title}</h2>
        {href && <Link href={href} className="flex items-center gap-2 pr-2 text-[14px] text-[#1163F0] hover:underline">Ver mais <svg viewBox="0 0 16 16" className="size-[15px]" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="7" /><path d="M4.5 8h7M8.5 5l3 3-3 3" /></svg></Link>}</div>
      <Carousel label={title}>{items.map((e) => <ExtCard key={e.id} e={e} />)}</Carousel>
    </section>
  );
}
export default async function Home() {
  const [destaque, populares, recentes, alta, cats] = await Promise.all([
    listPublic({ destaque: true, limite: 6, ordem: "tendencia" }), listPublic({ ordem: "instalacoes", limite: 18 }), listPublic({ ordem: "recentes", limite: 18 }), listPublic({ ordem: "tendencia", limite: 18 }), categoryCounts(),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ficha) }} />
      <Header atual="inicio" />
      <main className="bg-[#F0F0F0]"><div className="mx-auto max-w-[1192px] px-4 pb-[48px]">
        <h1 className="pt-[60px] text-center text-[clamp(28px,4vw,40px)] font-light leading-[56px] max-sm:pt-8 max-sm:leading-tight">Extensões para o Visual Studio Code</h1>
        <form action="/busca" className="mx-auto mt-[16px] flex h-[48px] max-w-[768px] border border-[#D0D0D0] bg-white shadow-[0_2px_4px_rgba(0,0,0,.1)]" role="search">
          <label htmlFor="q" className="sr-only">Buscar extensões</label><input id="q" name="q" placeholder="Buscar extensões do Visual Studio Code" className="min-w-0 flex-1 px-[11px] text-[18px] outline-none placeholder:text-[#666]" />
          <button className="grid w-[48px] place-items-center bg-acc text-white" aria-label="Buscar"><Lupa /></button>
        </form>
        <Section title="Em destaque" items={destaque.length >= 3 ? destaque : alta.slice(0, 6)} />
        <Section title="Mais populares" href="/busca?ordem=instalacoes" items={populares} />
        <Section title="Adicionadas recentemente" href="/busca?ordem=recentes" items={recentes} />
        {cats.length > 0 && <section className="mt-[50px]" aria-labelledby="cats"><h2 id="cats" className="mb-[17px] text-[20px]">Filtrar por categoria</h2>
          <ul className="grid grid-cols-2 gap-x-[15px] gap-y-[17px] sm:grid-cols-3 lg:grid-cols-6">{cats.map((c) => <li key={c.category}><Link href={`/busca?categoria=${encodeURIComponent(c.category)}`} className="flex h-[39px] items-center justify-center bg-[#E8E8E8] px-2 text-center text-[14px] hover:bg-[#DADADA]">{catLabel(c.category)}</Link></li>)}</ul></section>}
      </div></main>
      <Footer />
    </>
  );
}
