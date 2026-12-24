import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { Header, Footer } from "@/components/loja/chrome";
import { Steps, Step, Cmd, PageHead } from "@/components/loja/steps";
import { CopyLine } from "@/components/loja/copy";

export const metadata: Metadata = { title: "CLI encaixe", robots: { index: false } };
export const dynamic = "force-dynamic";

const COMANDOS: [string, string][] = [
  ["encaixe login", "Guarda o token da CLI neste computador (arquivo só seu, permissão 600)."],
  ["encaixe eu", "Mostra quem está conectado e as permissões do token."],
  ["encaixe lista", "Todas as extensões da loja: versão na loja, versão no Marketplace, instalações e status."],
  ["encaixe info EstevamSouza.pytrack", "Detalhes de uma extensão e todas as versões guardadas."],
  ["encaixe enviar ./minha-extensao", "Empacota a pasta com o vsce e sobe o .vsix para a loja (ou passe o .vsix direto)."],
  ["encaixe publicar EstevamSouza.pytrack", "Publica a versão mais nova da loja no Visual Studio Marketplace e mostra o log."],
  ["encaixe deploy", "Tudo de uma vez a partir da pasta atual: empacota, envia, publica e acompanha até o fim."],
  ["encaixe codigo EstevamSouza.pytrack", "Baixa o código-fonte completo, com todos os arquivos e pastas, em .zip."],
  ["encaixe fonte ./minha-extensao", "Guarda a pasta original do projeto junto da versão (sem .git, node_modules e segredos)."],
  ["encaixe conferir", "Mostra o que falta antes de publicar. Não envia nada."],
  ['encaixe publicar EstevamSouza.pytrack --em "2026-12-28 09:00"', "Agenda a publicação. Use encaixe cancelar para desfazer."],
  ["encaixe trabalhos 12", "Log completo de uma publicação. Sem número, lista as últimas."],
  ["encaixe baixar EstevamSouza.pytrack --versao 1.0.1", "Baixa um .vsix guardado na loja."],
];

export default async function CliPage() {
  await requireAdmin();
  return (
    <>
      <Header atual="cli" />
      <main>
        <PageHead kicker="CLI encaixe" title="Publique extensões do VS Code sem sair do terminal" lead="A CLI conversa com a loja: sobe o .vsix, põe na fila de publicação e mostra o log do Marketplace em tempo real. O token do Marketplace fica só no servidor; no seu computador fica apenas um token da loja, que você revoga quando quiser." />
        <div className="mx-auto grid max-w-[1160px] grid-cols-[minmax(0,1fr)] gap-14 px-4 py-14 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Steps>
            <Step title="Tenha o Node.js 18 ou mais novo">
              <p>A CLI é um arquivo só, sem dependências. Confira a versão:</p>
              <Cmd lines={["node --version"]} />
            </Step>

            <Step title="Crie um token no painel">
              <p>Entre no <Link href="/painel/tokens" className="text-link underline">painel, em CLI e tokens</Link>, dê um nome (por exemplo “MacBook”) e copie o valor. Ele começa com <code className="bg-[#F2F2F2] px-1">enc_</code> e aparece uma vez só.</p>
            </Step>
            <Step title="Instale a CLI">
              <p>O painel já mostra o comando com o token dentro. Ele baixa a CLI para <code className="bg-[#F2F2F2] px-1">~/.local/bin/encaixe</code> e conecta. Sem um token válido, os arquivos da CLI não são entregues.</p>
              <CopyLine text={'curl -fsSL -H "Authorization: Bearer $ENCAIXE_TOKEN" https://lojaextensoes.sysresearch.com.br/cli/instalar.sh | sh'} dark />
            </Step>
            <Step title="Confira a conexão">
              <Cmd lines={["encaixe diagnostico", ["", "# para trocar de token: encaixe login"]]} />
            </Step>
            <Step title="Publique">
              <p>Na pasta da extensão (onde está o <code className="bg-[#F2F2F2] px-1">package.json</code>), suba a versão e rode o deploy:</p>
              <Cmd lines={["encaixe versao patch", "encaixe deploy --testar", "encaixe deploy"]} />
              <p>O deploy empacota com o vsce, envia, publica no Marketplace e acompanha até o fim. Versão repetida é recusada: suba o número antes.</p>
            </Step>
            <Step title="Em CI (GitHub Actions)">
              <p>Guarde o token como segredo do repositório e use as variáveis de ambiente:</p>
              <Cmd lines={[["", "# ENCAIXE_TOKEN vem de secrets.ENCAIXE_TOKEN"], "curl -fsSLo encaixe.mjs -H \"Authorization: Bearer $ENCAIXE_TOKEN\" https://lojaextensoes.sysresearch.com.br/cli/encaixe.mjs", "node encaixe.mjs deploy ."]} />
            </Step>
          </Steps>
          <aside className="space-y-6">
            <div className="border border-[#E5E5E5] p-5">
              <h2 className="text-[17px] font-semibold">Todos os comandos</h2>
              <dl className="mt-4 space-y-4 text-[14px]">
                {COMANDOS.map(([c, d]) => (
                  <div key={c}><dt className="font-mono text-[13px] font-semibold text-[#101820]">{c}</dt><dd className="mt-1 text-[#555]">{d}</dd></div>
                ))}
              </dl>
            </div>
            <div className="bg-[#101820] p-5 text-[14px] leading-relaxed text-[#C9D3DC]">
              <h2 className="text-[16px] font-semibold text-white">Segurança</h2>
              <p className="mt-2">O token da loja só envia e publica as extensões do publisher EstevamSouza. Cada uso fica registrado na auditoria com data e IP. Revogue a qualquer momento no painel.</p>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
