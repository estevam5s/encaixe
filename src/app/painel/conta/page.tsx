import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { lerConta, origemDoPat, publicador } from "@/lib/pat";
import { Badge, Empty, KpiTile, PageTitle, Pane } from "@/components/painel/ui";
import { VerifyPat } from "@/components/painel/forms";
import { ContaForm, Copiar, TrocarToken } from "@/components/painel/conta";

export const metadata = { title: "Conta e token" };

const FIM_GLOBAL = "2027-01-27";
const dias = (d: string) => Math.ceil((+new Date(`${d}T12:00:00-03:00`) - Date.now()) / 864e5);
const br = (d: string) => d.split("-").reverse().join("/");
const YAML = `permissions:
  contents: read
  id-token: write
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with:
      node-version: 22
  - run: npm ci
  - run: npx @vscode/vsce@4 publish --oidc`;
const NOME: Record<string, string> = { trocar_token_marketplace: "Token trocado", trocar_token_recusado: "Token novo recusado", verificar_token_marketplace: "Token testado", voltar_token_servidor: "Voltou ao token do servidor", conta_marketplace: "Conta alterada" };

const Fora = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="cb-btn cb-btn-sm">{children} <ExternalLink size={13} /></a>;

export default async function Conta() {
  await requireAdmin();
  const [c, exts, hist] = await Promise.all([
    lerConta(),
    q<{ id: string; nome: string; gh_repo: string | null }>("select publisher||'.'||name id, display_name nome, gh_repo from extensions where status<>'arquivada' order by (gh_repo is null), name"),
    q<{ action: string; detail: { ok?: boolean }; at: string }>("select action, detail, at from audit_log where action = any($1) order by id desc limit 10", [Object.keys(NOME)]),
  ]);
  const pub = publicador(), origem = origemDoPat(), global = c.tipo === "todas";
  const fim = [c.vence_em, global ? FIM_GLOBAL : null].filter(Boolean).sort()[0] as string | undefined;
  const faltam = fim ? dias(fim) : null;
  const tokens = c.organizacao ? `https://dev.azure.com/${c.organizacao}/_usersSettings/tokens` : "https://aex.dev.azure.com/me?mkt=pt-BR";
  const gestao = `https://marketplace.visualstudio.com/manage/publishers/${pub}`;
  return (
    <>
      <PageTitle title="Conta e token" sub="A conta da Microsoft que publica as extensões e o token que o Encaixe usa.">
        <Fora href={gestao}>Abrir o publicador</Fora><Fora href={tokens}>Pegar token novo</Fora>
      </PageTitle>
      {global && (
        <div role="status" className="mb-4 rounded-[18px] bg-[var(--cb-warn-soft)] px-5 py-4 text-[14px] leading-relaxed">
          <b>{dias(FIM_GLOBAL) > 0 ? `Em ${dias(FIM_GLOBAL)} dias este tipo de token para de funcionar.` : "Este tipo de token parou de funcionar."}</b> A Microsoft desliga em 27/01/2027 os tokens que valem para todas as organizações, e o que está em uso é um deles. O caminho que ela recomenda é o Trusted Publishing, explicado abaixo. <a className="underline underline-offset-4" href="https://code.visualstudio.com/api/working-with-extensions/publishing-extension#secure-automated-publishing-to-visual-studio-marketplace" target="_blank" rel="noopener noreferrer">Aviso oficial</a>
        </div>
      )}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Pane title="Publicador"><p className="text-[19px] font-semibold">{pub}</p><p className="cb-muted mt-1 text-[12.5px]">{exts.length} extensões na loja</p></Pane>
          <Pane title="Conta Microsoft"><p className="truncate text-[15px] font-semibold" title={c.email}>{c.email || "Ainda não informada"}</p><p className="cb-muted mt-1 text-[12.5px]">{c.organizacao ? `dev.azure.com/${c.organizacao}` : "Preencha abaixo para o link do token abrir direto"}</p></Pane>
          <Pane title="Token em uso"><p className="flex items-center gap-2 text-[15px] font-semibold">{origem ? (c.teste_ok === false ? <Badge k="erro">recusado</Badge> : c.teste_ok ? <Badge k="ok">aceito</Badge> : <Badge k="aviso">sem teste recente</Badge>) : <Badge k="erro">faltando</Badge>}{c.token_fim && <span className="font-mono text-[13px]">…{c.token_fim}</span>}</p><p className="cb-muted mt-1 text-[12.5px]">{origem === "painel" ? "guardado cifrado no Encaixe" : origem ? "vem do servidor" : "nenhum"}{c.testado_em ? `, testado em ${dateTime(c.testado_em)}` : ""}</p></Pane>
          <KpiTile label="Dias até parar" value={Math.max(0, faltam ?? 0)} foot={fim ? `em ${br(fim)}` : "vencimento não informado"} />
        </div>

        <Pane className="col-span-12 xl:col-span-7" title="Pegar um token novo" action={<Copiar texto="Encaixe (Marketplace)" rotulo="Copiar o nome sugerido" />}>
          <ol className="grid list-decimal gap-3.5 pl-5 text-[13.5px] leading-relaxed marker:font-semibold">
            <li>Entre no Azure DevOps {c.email ? <>com a conta <b>{c.email}</b></> : "com a conta da Microsoft dona do publicador"}. <span className="mt-1.5 flex flex-wrap gap-2"><Fora href={tokens}>{c.organizacao ? "Abrir meus tokens" : "Ver minhas organizações"}</Fora><Fora href="https://account.microsoft.com/security">Segurança da conta Microsoft</Fora></span></li>
            {!c.organizacao && <li>Abra a organização e, no ícone de pessoa com engrenagem, escolha <b>Personal access tokens</b>.</li>}
            <li>Clique em <b>New Token</b>. Em <b>Organization</b>, escolha a sua organização. Em <b>Scopes</b>, marque <b>Custom defined</b>, depois <b>Show all scopes</b> e, em <b>Marketplace</b>, marque <b>Manage</b>.</li>
            <li>Escolha a validade, clique em <b>Create</b> e copie. O Azure mostra o token uma vez só.</li>
            <li>Cole aqui. O Encaixe testa no Marketplace antes de guardar; se ele for recusado, o antigo continua valendo.</li>
          </ol>
          <div className="mt-5 border-t border-border pt-5"><TrocarToken doPainel={origem === "painel"} /></div>
        </Pane>
        <div className="col-span-12 grid content-start gap-4 xl:col-span-5">
          <Pane title="Conta da Microsoft"><ContaForm email={c.email} organizacao={c.organizacao} observacao={c.observacao} /></Pane>
          <Pane title="Testar o que está em uso"><VerifyPat /></Pane>
          <Pane title="Últimas mudanças">{hist.length ? <ul className="grid gap-2 text-[13px]">{hist.map((h, i) => <li key={i} className="flex items-center justify-between gap-3"><span>{NOME[h.action]}{h.detail?.ok === false && <span className="text-[var(--cb-down)]">, não passou</span>}</span><span className="cb-faint text-[12px]">{dateTime(h.at)}</span></li>)}</ul> : <Empty title="Nenhuma mudança ainda" />}</Pane>
        </div>

        <Pane className="col-span-12" title="Publicar sem token: Trusted Publishing" action={<Fora href={gestao}>Abrir o publicador</Fora>}>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div><ol className="grid list-decimal gap-3 pl-5 text-[13.5px] leading-relaxed">
              <li>No publicador, abra <b>Trusted Publishing</b> e depois <b>Create</b>.</li>
              <li>Preencha com a linha da extensão ao lado e crie. Em repositório particular, rode o fluxo em até 48 horas.</li>
              <li>No fluxo do GitHub, troque o passo de publicar por este e envie uma tag.</li>
            </ol>
              <div className="mt-4 overflow-hidden rounded-[14px] border border-border"><div className="flex items-center justify-between border-b border-border px-3 py-2 text-[12.5px]"><span className="font-mono">ci.yml</span><Copiar texto={YAML} /></div><pre className="cb-scroll overflow-x-auto p-3 font-mono text-[12px] leading-relaxed">{YAML}</pre></div>
              <p className="cb-muted mt-3 text-[12.5px]">O GitHub prova quem é a cada publicação, e a credencial vale 15 minutos. Vale para publicação por tag; o botão Publicar do Encaixe continua usando o token.</p></div>
            <div className="cb-scroll max-h-[460px] overflow-auto"><table className="w-full min-w-[520px] text-left text-[13px]"><thead className="sticky top-0 bg-card"><tr className="cb-muted border-b border-border text-[12px]"><th className="py-2 font-medium">Extensão</th><th className="font-medium">Dono</th><th className="font-medium">Repositório</th><th className="font-medium">Fluxo</th></tr></thead><tbody>
              {exts.map((e) => { const [dono, repo] = (e.gh_repo ?? "").split("/"); return <tr key={e.id} className="border-b border-border last:border-0"><td className="py-2.5 pr-3 font-medium"><Link href={`/painel/extensoes/${e.id}`} className="hover:underline">{e.nome}</Link></td>{repo ? <><td className="pr-3 font-mono text-[12.5px]">{dono}</td><td className="pr-3 font-mono text-[12.5px]">{repo}</td><td className="font-mono text-[12.5px]">ci.yml</td></> : <td colSpan={3} className="cb-faint"><Link href="/painel/github" className="underline underline-offset-4">Ligar a um repositório</Link></td>}</tr>; })}
            </tbody></table></div>
          </div>
        </Pane>
      </div>
    </>
  );
}
