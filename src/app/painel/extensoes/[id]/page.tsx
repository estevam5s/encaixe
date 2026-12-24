import Link from "next/link";
import { notFound } from "next/navigation";
import { Code2, CircleDashed, ExternalLink, Download, Store, Trash2, Star, Eye, EyeOff, Archive, ArchiveRestore } from "lucide-react";
import { q, one } from "@/lib/db";
import { parseId, catLabel } from "@/lib/catalog";
import { bytes, dateTime, ago, num } from "@/lib/format";
import { patConfigured } from "@/lib/publisher";
import { PageTitle, Pane, Badge, AreaChart, KpiTile, Empty, Score } from "@/components/painel/ui";
import { relatorios } from "@/lib/qualidade";
import { dailySeries, pct } from "@/lib/daily";
import { versoesComPasta } from "@/lib/fonte";
import { PublishButton, MetaForm } from "@/components/painel/forms";
import { Uploader } from "@/components/painel/uploader";
import { flagsAction, deleteVersionAction } from "../../actions";

export const metadata = { title: "Extensão" };

type E = {
  id: number; publisher: string; name: string; display_name: string; short_description: string | null; status: string; featured: boolean; visible: boolean;
  latest_version: string | null; mk_version: string | null; mk_installs: string | null; mk_downloads: string | null; mk_rating: string | null; mk_rating_count: number | null;
  mk_published_at: string | null; mk_updated_at: string | null; mk_synced_at: string | null; categories: string[]; tags: string[]; notes: string | null;
  engine: string | null; repository: string | null; contributes: Record<string, number>; has_icon: boolean; readme: string | null;
};

function Flag({ id, field, value, children, title }: { id: number; field: string; value: string; children: React.ReactNode; title: string }) {
  return (
    <form action={flagsAction}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="field" value={field} /><input type="hidden" name="value" value={value} />
      <button className="cb-btn cb-btn-sm" title={title}>{children}</button>
    </form>
  );
}

export default async function ExtPage({ params }: { params: Promise<{ id: string }> }) {
  const p = parseId((await params).id);
  if (!p) notFound();
  const e = await one<E>(`select * from extensions where lower(publisher)=lower($1) and name=$2`, p);
  if (!e) notFound();
  const id = `${e.publisher}.${e.name}`;
  const [versions, jobs, d60, [rel], pastas] = await Promise.all([
    q<{ id: number; version: string; size_bytes: string; sha256: string; engine: string | null; source: string; created_at: string; published_at: string | null; file_count: number | null }>(
      "select id, version, size_bytes, sha256, engine, source, created_at, published_at, file_count from versions where extension_id=$1 order by created_at desc", [e.id]),
    q<{ id: number; status: string; via: string; created_at: string; finished_at: string | null; version: string }>(
      "select j.id, j.status, j.via, j.created_at, j.finished_at, v.version from publish_jobs j join versions v on v.id=j.version_id where j.extension_id=$1 order by j.id desc limit 10", [e.id]),
    dailySeries(180, e.id), relatorios(e.id), versoesComPasta(id),
  ]);
  const semana: { x: string; y: number }[] = [];
  for (let i = d60.length % 7; i < d60.length; i += 7) semana.push({ x: `semana de ${d60[i].day.slice(8)}/${d60[i].day.slice(5, 7)}`, y: d60.slice(i, i + 7).reduce((a, d) => a + d.installs, 0) });
  const janela = (k: "installs" | "uninstalls" | "views" | "downloads", ate: number) => d60.slice(d60.length - ate - 30, d60.length - ate).reduce((a, d) => a + d[k], 0);
  const i30 = janela("installs", 0), p30 = janela("installs", 30);
  const pat = patConfigured();
  return (
    <>
      <div className="mb-2"><Link href="/painel/extensoes" className="cb-muted text-[13px] font-semibold hover:underline">Extensões</Link></div>
      <PageTitle title={e.display_name} sub={<span className="font-mono text-[12.5px]">{id}</span>}>
        {versions.length > 0 && <Link href={`/painel/extensoes/${id}/codigo`} className="cb-btn cb-btn-ink"><Code2 size={15} /> Ver código</Link>}
        {versions.length > 0 && <a href={`/painel/api/codigo/${id}?o=${pastas.includes(e.latest_version ?? "") ? "pasta" : "pacote"}`} className="cb-btn"><Download size={15} /> Baixar código (.zip)</a>}
        <Link href={`/itens/${id}`} className="cb-btn"><Store size={15} /> Na loja</Link>
        {e.mk_version && <a href={`https://marketplace.visualstudio.com/items?itemName=${id}`} target="_blank" rel="noopener" className="cb-btn"><ExternalLink size={15} /> Marketplace</a>}
        {e.latest_version && versions.length > 0 && <a href={`/i/${id}/baixar?v=${e.latest_version}`} className="cb-btn"><Download size={15} /> .vsix</a>}
      </PageTitle>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
          <KpiTile i={0} tone="sky" label="Instalações" tip="Do Marketplace, na última leitura." value={Number(e.mk_installs ?? 0)} foot={`lido ${ago(e.mk_synced_at)}`} />
          <KpiTile i={1} tone="mint" label="Em 30 dias" tip="Instalações dos últimos 30 dias, comparadas com os 30 anteriores." value={i30} delta={pct(i30, p30)} foot={`${num(p30)} nos 30 anteriores`} />
          <KpiTile i={2} tone="lemon" label="Remoções em 30 dias" tip="Quantas pessoas desinstalaram no período." value={janela("uninstalls", 0)} foot={`${num(janela("views", 0))} visitas à página, ${num(janela("downloads", 0))} downloads`} />
          <KpiTile i={3} tone="coral" label="Nota" tip="Média das avaliações no Marketplace." value={Number(e.mk_rating ?? 0)} fmt="nota" foot={<span>{e.mk_rating_count ? `${e.mk_rating_count} ${e.mk_rating_count === 1 ? "avaliação" : "avaliações"}` : "ninguém avaliou ainda"}</span>} />
        </div>

        <Pane i={1} className="col-span-12 xl:col-span-7" title="Publicar no Marketplace" tip="Roda o vsce no servidor com o token do publisher. O log aparece aqui e fica em Publicações.">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px]">
            <Badge k={e.status} />
            <span className="cb-muted">Na loja: <b className="font-mono text-[var(--cb-text)]">{e.latest_version ?? "-"}</b></span>
            <span className="cb-muted">No Marketplace: <b className="font-mono text-[var(--cb-text)]">{e.mk_version ?? "não publicada"}</b></span>
            {e.mk_version && e.latest_version && e.mk_version !== e.latest_version && <Badge k="aviso">versões diferentes</Badge>}
          </div>
          <PublishButton versions={versions.map((v) => ({ id: v.id, version: v.version, published: !!v.published_at || v.version === e.mk_version }))} disabled={pat ? undefined : "Servidor sem VSCE_PAT"} />
          <div className="mt-6 border-t border-[var(--cb-line)] pt-5">
            <h3 className="mb-3 text-[14px] font-medium">Enviar uma versão nova</h3>
            <Uploader compact />
          </div>
        </Pane>

        <Pane i={2} className="col-span-12 xl:col-span-5" title="Na loja pública">
          <div className="flex flex-wrap gap-2">
            {e.featured
              ? <Flag id={e.id} field="featured" value="false" title="Tirar de Em destaque"><Star size={14} className="fill-current" /> Em destaque</Flag>
              : <Flag id={e.id} field="featured" value="true" title="Pôr em Em destaque"><Star size={14} /> Destacar</Flag>}
            {e.visible
              ? <Flag id={e.id} field="visible" value="false" title="Esconder da loja"><Eye size={14} /> Visível</Flag>
              : <Flag id={e.id} field="visible" value="true" title="Mostrar na loja"><EyeOff size={14} /> Escondida</Flag>}
            {e.status === "arquivada"
              ? <Flag id={e.id} field="status" value={e.mk_version ? "publicada" : "rascunho"} title="Tirar do arquivo"><ArchiveRestore size={14} /> Desarquivar</Flag>
              : <Flag id={e.id} field="status" value="arquivada" title="Arquivar: some da loja e das contas"><Archive size={14} /> Arquivar</Flag>}
          </div>
          <p className="cb-muted mt-3 text-[12.5px]">Arquivar não tira nada do Marketplace oficial: só esconde aqui.</p>
          <div className="mt-5"><MetaForm e={e} /></div>
        </Pane>

        <Pane i={3} className="col-span-12 xl:col-span-7" title="Instalações por semana" tip="Últimos seis meses, lidos do Marketplace.">
          <AreaChart points={semana} height={260} />
        </Pane>

        <Pane i={4} className="col-span-12 xl:col-span-5" title="Ficha">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[13px]">
            <dt className="cb-muted">Categorias</dt><dd>{e.categories.map(catLabel).join(", ") || "-"}</dd>
            <dt className="cb-muted">VS Code</dt><dd className="font-mono">{e.engine ?? "-"}</dd>
            <dt className="cb-muted">Publicada em</dt><dd>{dateTime(e.mk_published_at)}</dd>
            <dt className="cb-muted">Atualizada</dt><dd>{dateTime(e.mk_updated_at)}</dd>
            <dt className="cb-muted">Repositório</dt><dd className="min-w-0 truncate">{e.repository ? <a href={e.repository} target="_blank" rel="noopener" className="underline">{e.repository.replace(/^https?:\/\//, "")}</a> : "-"}</dd>
            <dt className="cb-muted">Ícone e README</dt><dd>{e.has_icon ? "ícone ok" : "sem ícone"}, {e.readme ? `README com ${Math.round(e.readme.length / 100) / 10} mil caracteres` : "sem README"}</dd>
            <dt className="cb-muted">Recursos</dt><dd>{Object.entries(e.contributes || {}).map(([k, n]) => `${k} ${n}`).join(", ") || "-"}</dd>
          </dl>
        </Pane>

        {rel && <Pane className="col-span-12" title="Qualidade da página e do pacote" action={<Score v={rel.nota} />}>
          {rel.alertas.map((a, k) => <p key={k} className="mb-2 flex flex-wrap items-center gap-2 text-[13.5px]"><Badge k={a.nivel} >{a.nivel === "erro" ? "grave" : "aviso"}</Badge>{a.texto}{a.arquivo && <Link className="underline" href={`/painel/extensoes/${id}/codigo?o=pacote&f=${encodeURIComponent(a.arquivo)}`}>{a.arquivo}</Link>}</p>)}
          <ul className="grid gap-x-8 gap-y-2 md:grid-cols-2">{rel.itens.filter((i) => !i.ok).map((i) => <li key={i.nome} className="flex gap-2.5 text-[13.5px]"><CircleDashed size={16} className="mt-0.5 shrink-0 text-[var(--cb-warn)]" /><span>{i.nome}<span className="block text-[12.5px] text-muted-foreground">{i.dica}</span></span></li>)}</ul>
          {rel.itens.every((i) => i.ok) && !rel.alertas.length && <p className="text-[13.5px] text-muted-foreground">Nada a corrigir.</p>}
        </Pane>}

        <Pane i={5} className="col-span-12" title="Versões guardadas">
          {versions.length ? (
            <div className="cb-scroll overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead><tr className="cb-muted border-b border-[var(--cb-line)] text-[12px]"><th className="py-2">Versão</th><th>Origem</th><th>Enviada</th><th>No Marketplace</th><th>Tamanho</th><th>SHA-256</th><th /></tr></thead>
                <tbody>
                  {versions.map((v) => (
                    <tr key={v.id} className="border-b border-[var(--cb-line)] last:border-0">
                      <td className="py-2.5 font-mono font-semibold">{v.version}</td>
                      <td>{v.source === "importacao" ? "acervo do HD" : v.source === "github" ? "GitHub" : v.source === "cli" ? "terminal" : "painel"}</td>
                      <td>{dateTime(v.created_at)}</td>
                      <td>{v.published_at ? <Badge k="publicada" /> : v.version === e.mk_version ? <Badge k="publicada" /> : <span className="cb-faint">não</span>}</td>
                      <td>{bytes(v.size_bytes)}</td>
                      <td className="cb-faint font-mono text-[11.5px]" title={v.sha256}>{v.sha256.slice(0, 12)}</td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1">
                          <Link href={`/painel/extensoes/${id}/codigo?v=${v.version}`} className="cb-btn cb-btn-sm cb-btn-ghost" aria-label={`Código da ${v.version}`} title="Ver o código"><Code2 size={14} /></Link>
                          <a href={`/i/${id}/baixar?v=${v.version}`} className="cb-btn cb-btn-sm cb-btn-ghost" aria-label={`Baixar ${v.version}`}><Download size={14} /></a>
                          {!v.published_at && v.version !== e.mk_version && (
                            <form action={deleteVersionAction}><input type="hidden" name="version_id" value={v.id} /><button className="cb-btn cb-btn-sm cb-btn-ghost" aria-label={`Apagar ${v.version}`} title="Apagar esta versão (só as não publicadas)"><Trash2 size={14} /></button></form>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty title="Nenhum .vsix guardado">Esta extensão veio só da leitura do Marketplace. Envie o .vsix para ter cópia e poder publicar daqui.</Empty>}
        </Pane>

        <Pane i={6} className="col-span-12" title="Publicações desta extensão">
          {jobs.length ? (
            <ul className="grid gap-1">
              {jobs.map((j) => (
                <li key={j.id} className="cb-row flex items-center justify-between gap-3 rounded-[12px] px-2 py-2 text-[13px]">
                  <Link href={`/painel/publicacoes?id=${j.id}`} className="min-w-0 truncate"><b className="font-mono">{j.version}</b> <span className="cb-muted">#{j.id}, pelo {j.via === "github" ? "GitHub" : j.via === "cli" ? "terminal" : "painel"}, {ago(j.created_at)}</span></Link>
                  <Badge k={j.status} />
                </li>
              ))}
            </ul>
          ) : <Empty title="Ainda não publicada pela loja" />}
        </Pane>
      </div>
    </>
  );
}
