import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer, Lupa } from "@/components/loja/chrome";
import { ExtCard } from "@/components/loja/card";
import { listPublic } from "@/lib/catalog";

export const metadata: Metadata = { title: "Página não encontrada", robots: { index: false, follow: false } };

export default async function NotFound() {
  const itens = await listPublic({ ordem: "instalacoes", limite: 6 }).catch(() => []);
  return (
    <>
      <Header />
      <main className="bg-[#F0F0F0]">
        <div className="mx-auto max-w-[1192px] px-4 py-16 text-center">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-acc-ink">Erro 404</p>
          <h1 className="mt-3 text-[clamp(28px,4vw,40px)] font-light leading-tight">Página não encontrada</h1>
          <p className="mx-auto mt-3 max-w-[560px] text-[16px] text-[#424242]">O endereço pode ter mudado ou a extensão saiu da loja. Procure pelo nome ou veja as mais instaladas.</p>
          <form action="/busca" role="search" className="mx-auto mt-6 flex h-[48px] max-w-[640px] border border-[#D0D0D0] bg-white">
            <label htmlFor="q404" className="sr-only">Buscar extensões</label><input id="q404" name="q" placeholder="Buscar extensões" className="min-w-0 flex-1 px-[11px] text-[18px] outline-none placeholder:text-[#666]" />
            <button className="grid w-[48px] place-items-center bg-acc text-white" aria-label="Buscar"><Lupa /></button>
          </form>
          <p className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[14px]"><Link href="/" className="text-[#0065B3] underline">Voltar à loja</Link><Link href="/busca" className="text-[#0065B3] underline">Ver todas</Link><Link href="/legal" className="text-[#0065B3] underline">Documentos legais</Link></p>
          {itens.length > 0 && <section aria-label="Mais instaladas" className="mt-14 text-left"><h2 className="mb-4 text-[20px]">Mais instaladas</h2><div className="flex flex-wrap gap-4">{itens.map((e) => <ExtCard key={e.id} e={e} />)}</div></section>}
        </div>
      </main>
      <Footer />
    </>
  );
}
