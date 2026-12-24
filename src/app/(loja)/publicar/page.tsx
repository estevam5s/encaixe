import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { Upload, Send, Activity, TerminalSquare } from "lucide-react";
import { Header, Footer } from "@/components/loja/chrome";
import { Steps, Step, Cmd, PageHead } from "@/components/loja/steps";

export const metadata: Metadata = { title: "Publicar extensões", robots: { index: false } };
export const dynamic = "force-dynamic";

const FLUXO = [
  { i: Upload, t: "Enviar", d: "Arraste o .vsix no painel ou use encaixe enviar. A loja abre o pacote, confere publisher, versão e engines.vscode e guarda o arquivo." },
  { i: Send, t: "Publicar", d: "O botão Publicar (ou encaixe publicar) põe a versão na fila. O servidor roda o vsce com o token do Marketplace, que nunca sai de lá." },
  { i: Activity, t: "Acompanhar", d: "O log do vsce aparece ao vivo. A cada 6 horas a loja lê instalações e notas no Marketplace e guarda o histórico." },
];

export default async function Publicar() {
  await requireAdmin();
  return (
    <>
      <Header atual="publicar" />
      <main>
        <PageHead kicker="Para quem publica" title="Uma ponte entre a sua pasta e o Visual Studio Marketplace" lead="A Encaixe guarda cada versão de cada extensão, publica no Marketplace oficial com um clique ou um comando e mostra como cada uma está indo. É a mesma publicação do vsce, com histórico e auditoria." />
        <div className="mx-auto max-w-[1160px] px-4">
          <ul className="grid gap-px border border-[#E5E5E5] bg-[#E5E5E5] md:grid-cols-3">
            {FLUXO.map(({ i: I, t, d }) => (
              <li key={t} className="bg-white p-6">
                <I className="size-6 text-acc-ink" strokeWidth={1.6} />
                <h2 className="mt-4 text-[19px] font-semibold">{t}</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-[#444]">{d}</p>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-14 py-14 lg:grid-cols-2 [&>*]:min-w-0">
            <section>
              <h2 className="mb-8 text-[26px] font-light">Pelo painel</h2>
              <Steps>
                <Step title="Prepare o pacote">
                  <p>Na pasta da extensão, com o <code className="bg-[#F2F2F2] px-1">publisher</code> igual a EstevamSouza no package.json:</p>
                  <Cmd lines={["npx @vscode/vsce package"]} />
                </Step>
                <Step title="Envie em Painel, Enviar .vsix">
                  <p>Arraste um ou vários arquivos. Cada um mostra o progresso e o resultado: extensão nova, versão nova ou versão repetida.</p>
                </Step>
                <Step title="Clique em Publicar">
                  <p>Na página da extensão, escolha a versão e publique. O log aparece na hora e fica em Publicações.</p>
                </Step>
              </Steps>
            </section>
            <section>
              <h2 className="mb-8 text-[26px] font-light">Pelo terminal</h2>
              <div className="border border-[#E5E5E5] p-6">
                <TerminalSquare className="size-6 text-acc-ink" strokeWidth={1.6} />
                <p className="mt-4 text-[15px] leading-relaxed text-[#444]">A CLI <b>encaixe</b> faz o mesmo caminho em um comando: empacota, envia, publica e acompanha.</p>
                <div className="mt-4"><Cmd lines={["curl -fsSL -H \"Authorization: Bearer $ENCAIXE_TOKEN\" https://lojaextensoes.sysresearch.com.br/cli/instalar.sh | sh", "encaixe login", "encaixe deploy ./minha-extensao"]} /></div>
                <Link href="/cli" className="mt-5 inline-flex h-10 items-center bg-acc px-5 text-[15px] font-semibold text-white hover:bg-acc-ink">Ver o passo a passo da CLI</Link>
              </div>
              <div className="mt-6 bg-[#F6F6F6] p-6 text-[14px] leading-relaxed text-[#444]">
                <h3 className="text-[16px] font-semibold text-black">Regras que a loja confere</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>O arquivo é um .vsix de verdade (zip com extension.vsixmanifest e package.json).</li>
                  <li>O publisher é EstevamSouza.</li>
                  <li>A versão segue o padrão 1.2.3 e ainda não existe com outro conteúdo.</li>
                  <li>Até 60 MB por arquivo.</li>
                </ul>
              </div>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
