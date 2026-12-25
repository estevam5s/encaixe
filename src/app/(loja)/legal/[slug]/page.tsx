import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header, Footer } from "@/components/loja/chrome";
import { PageHead } from "@/components/loja/steps";
import { Corpo } from "@/components/loja/legal";
import { LEGAL, LEGAL_DATA, docLegal, enderecoLegal } from "@/lib/legal";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params, d = docLegal(slug);
  return d ? { title: d.titulo, description: `${d.resumo} Documento da Encaixe, atualizado em ${LEGAL_DATA}.`, alternates: { canonical: `/legal/${slug}` } } : { title: "Página não encontrada", robots: { index: false } };
}

export default async function Documento({ params }: Props) {
  const d = docLegal((await params).slug);
  if (!d) notFound();
  return (
    <>
      <Header trilha={[{ l: "Visual Studio Code", href: "/" }, { l: "Documentos legais", href: "/legal" }, { l: d.titulo }]} />
      <main>
        <PageHead kicker={`Atualizado em ${LEGAL_DATA}`} title={d.titulo} lead={d.resumo} />
        <div className="mx-auto grid max-w-[1160px] gap-12 px-4 py-12 lg:grid-cols-[minmax(0,1fr)_260px]">
          <article className="max-w-[760px] space-y-9 text-[16px] leading-[26px] text-[#333] [&_code]:bg-[#F0F0F0] [&_code]:px-1 [&_code]:text-[14px]">
            {d.secoes!.map((s) => <section key={s.h}><h2 className="mb-3 text-[21px] font-semibold text-black">{s.h}</h2><div className="space-y-3"><Corpo s={s} /></div></section>)}
          </article>
          <nav aria-label="Outros documentos"><h2 className="text-[16px] font-semibold">Outros documentos</h2><ul className="mt-3 space-y-2 text-[14px]">{LEGAL.filter((x) => x !== d).map((x) => <li key={x.slug}><Link href={enderecoLegal(x)} className="text-[#0065B3] underline">{x.titulo}</Link></li>)}</ul></nav>
        </div>
      </main>
      <Footer />
    </>
  );
}
