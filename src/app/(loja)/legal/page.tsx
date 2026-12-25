import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "@/components/loja/chrome";
import { PageHead } from "@/components/loja/steps";
import { LEGAL, LEGAL_DATA, enderecoLegal } from "@/lib/legal";

export const metadata: Metadata = { title: "Documentos legais", description: "Termos de uso, privacidade, cookies, LGPD, licença, tratamento de dados, retenção, SLA e segurança da Encaixe.", alternates: { canonical: "/legal" } };

export default function Legal() {
  return (
    <>
      <Header trilha={[{ l: "Visual Studio Code", href: "/" }, { l: "Documentos legais" }]} />
      <main>
        <PageHead kicker={`Atualizados em ${LEGAL_DATA}`} title="Documentos legais" lead="As regras da loja em linguagem simples." />
        <ul className="mx-auto grid max-w-[1160px] gap-4 px-4 py-12 sm:grid-cols-2 lg:grid-cols-3">
          {LEGAL.map((d) => <li key={d.slug}><Link href={enderecoLegal(d)} className="block h-full border border-[#D6D6D6] bg-white p-5 hover:border-black"><h2 className="text-[17px] font-semibold">{d.titulo}</h2><p className="mt-2 text-[14px] leading-[21px] text-[#424242]">{d.resumo}</p></Link></li>)}
        </ul>
      </main>
      <Footer />
    </>
  );
}
