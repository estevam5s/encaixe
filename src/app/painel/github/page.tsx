import Link from "next/link";
import { ExternalLink, GitBranch } from "lucide-react";
import { q } from "@/lib/db";
import { ago, dateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { PageTitle, Pane, Badge, KpiTile, Empty } from "@/components/painel/ui";
import { RepoForm } from "@/components/painel/forms";

export const metadata = { title: "GitHub" };

type Linha = { id: number; publisher: string; name: string; display_name: string; latest_version: string | null; mk_version: string | null; gh_repo: string | null; run_id: string | null; status: string | null; ref: string | null; sha: string | null; created_at: string | null };
type Run = { id: number; run_id: string; attempt: number; ref: string | null; sha: string | null; actor: string | null; version: string | null; status: string; created_at: string; finished_at: string | null; publisher: string; name: string; display_name: string; gh_repo: string | null };

const PALAVRA: Record<string, [string, string]> = { ok: ["ok", "passou"], falhou: ["falhou", "falhou"], rodando: ["publicando", "rodando"], cancelada: ["cancelada", "cancelada"] };
const ref = (r: string | null) => (r ?? "").replace(/^refs\/(heads|tags)\//, "");

export default async function GitHub() {
  await requireAdmin();
  const [exts, runs] = await Promise.all([
    q<Linha>(`select e.id, e.publisher, e.name, e.display_name, e.latest_version, e.mk_version, e.gh_repo, r.run_id, r.status, r.ref, r.sha, r.created_at
      from extensions e left join lateral (select * from ci_runs c where c.extension_id=e.id order by c.id desc limit 1) r on true
      where e.status <> 'arquivada' order by (e.gh_repo is null), r.created_at desc nulls last, e.name`),
    q<Run>(`select c.*, e.publisher, e.name, e.display_name, e.gh_repo from ci_runs c join extensions e on e.id=c.extension_id order by c.id desc limit 40`),
  ]);
  const ligadas = exts.filter((e) => e.gh_repo), passou = ligadas.filter((e) => e.status === "ok").length;
  return (
    <>
      <PageTitle title="GitHub" sub="Cada extensão tem um repositório. O GitHub Actions confere, empacota e publica por aqui.">
        <a href="https://github.com/estevam5s?tab=repositories" target="_blank" rel="noopener" className="cb-btn"><ExternalLink size={15} /> Repositórios</a>
      </PageTitle>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
          <KpiTile label="Repositórios ligados" value={ligadas.length} foot={`de ${exts.length} extensões`} />
          <KpiTile label="Passando" tip="Última execução do CI terminou bem." value={passou} foot={`${ligadas.filter((e) => !e.status).length} ainda sem execução`} />
          <KpiTile label="Com falha" value={ligadas.filter((e) => e.status === "falhou").length} foot="na última execução" />
          <KpiTile label="Execuções" tip="Últimas 40 guardadas nesta tela." value={runs.length} foot={runs[0] ? `a última ${ago(runs[0].created_at)}` : "nenhuma ainda"} />
        </div>

        <Pane className="col-span-12 xl:col-span-8" title="Extensões e repositórios">
          <ul className="divide-y divide-[var(--cb-line)]">
            {exts.map((e) => (
              <li key={e.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] sm:items-center sm:gap-4">
                <Link href={`/painel/extensoes/${e.publisher}.${e.name}`} className="min-w-0 text-[13.5px] hover:underline">
                  <b className="block truncate font-medium">{e.display_name}</b>
                  <span className="cb-faint block truncate font-mono text-[12px]">{e.latest_version ?? "-"}{e.mk_version && e.latest_version !== e.mk_version ? `, no Marketplace ${e.mk_version}` : ""}</span>
                </Link>
                <RepoForm id={e.id} repo={e.gh_repo} />
                <span className="flex items-center gap-2 text-[12.5px] sm:justify-end">
                  {e.status ? <a href={`https://github.com/${e.gh_repo}/actions/runs/${e.run_id}`} target="_blank" rel="noopener" title={e.created_at ? dateTime(e.created_at) : ""}><Badge k={PALAVRA[e.status]?.[0] ?? "x"}>{PALAVRA[e.status]?.[1] ?? e.status}</Badge></a> : <span className="cb-faint">{e.gh_repo ? "sem execução" : "não ligada"}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Pane>

        <div className="col-span-12 grid content-start gap-4 xl:col-span-4">
          <Pane title="Como publicar por aqui">
            <ol className="grid list-decimal gap-3 pl-5 text-[13.5px] leading-relaxed">
              <li>Suba a versão no repositório: <code className="font-mono text-[12.5px]">npm version patch</code></li>
              <li>Envie com a tag: <code className="font-mono text-[12.5px]">git push --follow-tags</code></li>
              <li>O GitHub confere o pacote, envia para a loja, publica no Marketplace e cria a release com o .vsix.</li>
            </ol>
          </Pane>
          <Pane title="Segurança da ligação">
            <p className="text-[13.5px] leading-relaxed text-muted-foreground">Nenhum repositório guarda senha. A cada execução o GitHub assina a identidade do repositório, a loja confere a assinatura e entrega um token de 30 minutos que só serve para aquela extensão. Publicar exige uma tag de versão; o resto só lê.</p>
          </Pane>
        </div>

        <Pane className="col-span-12" title="Últimas execuções">
          {runs.length ? (
            <ul className="divide-y divide-[var(--cb-line)]">
              {runs.map((r) => (
                <li key={r.id}>
                  <a href={`https://github.com/${r.gh_repo}/actions/runs/${r.run_id}`} target="_blank" rel="noopener" className="cb-row flex items-center justify-between gap-3 rounded-[12px] px-2 py-2.5 text-[13px]">
                    <span className="min-w-0"><b className="block truncate font-medium">{r.display_name} {r.version && <span className="cb-muted font-mono text-[12px]">{r.version}</span>}</b>
                      <span className="cb-faint flex items-center gap-1.5 truncate text-[12px]"><GitBranch size={12} /> {ref(r.ref)} <span className="font-mono">{r.sha?.slice(0, 7)}</span>, {r.actor}, {ago(r.created_at)}</span></span>
                    <Badge k={PALAVRA[r.status]?.[0] ?? "x"}>{PALAVRA[r.status]?.[1] ?? r.status}</Badge>
                  </a>
                </li>
              ))}
            </ul>
          ) : <Empty title="Nenhuma execução ainda">Aparecem aqui quando o GitHub Actions de um repositório ligado roda.</Empty>}
        </Pane>
      </div>
    </>
  );
}
