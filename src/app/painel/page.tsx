import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleDashed } from "lucide-react";
import { q, one } from "@/lib/db";
import { catLabel } from "@/lib/catalog";
import { ago } from "@/lib/format";
import { KpiTile, Pane, PageTitle, Spark, MiniRing, MiniBars, Gauge, BarsH, AreaChart, Donut, Heatmap, Badge, Land, Empty } from "@/components/painel/ui";
import { SyncButton } from "@/components/painel/forms";

export const metadata = { title: "Visão geral" };
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export default async function Overview() {
  const [k, series, top, cats, heat, health, jobs, lastSync, events] = await Promise.all([
    one<{ n: number; pub: number; rasc: number; installs: string; rating: string | null; rated: number; versions: number; jobs30: number; ok30: number; fail30: number; byweek: number[] }>(`
      select (select count(*)::int from extensions where status<>'arquivada') n,
             (select count(*)::int from extensions where status='publicada') pub,
             (select count(*)::int from extensions where status='rascunho') rasc,
             (select coalesce(sum(mk_installs),0) from extensions) installs,
             (select round(sum(mk_rating*mk_rating_count)/nullif(sum(mk_rating_count),0),2) from extensions where mk_rating is not null) rating,
             (select coalesce(sum(mk_rating_count),0)::int from extensions) rated,
             (select count(*)::int from versions) versions,
             (select count(*)::int from publish_jobs where created_at > now()-interval '30 days') jobs30,
             (select count(*)::int from publish_jobs where created_at > now()-interval '30 days' and status='publicada') ok30,
             (select count(*)::int from publish_jobs where created_at > now()-interval '30 days' and status='falhou') fail30,
             (select array_agg(coalesce(c,0) order by w) from generate_series(0,7) w left join lateral (
                select count(*)::int c from versions where created_at >= date_trunc('week', now()) - make_interval(weeks => 7 - w) and created_at < date_trunc('week', now()) - make_interval(weeks => 6 - w)) x on true) byweek`),
    q<{ day: string; installs: string }>(`select to_char(day,'DD/MM') as day, sum(installs) installs from stats_daily where day > now() - interval '90 days' group by stats_daily.day order by stats_daily.day`),
    q<{ publisher: string; name: string; display_name: string; mk_installs: string }>(`select publisher, name, display_name, mk_installs from extensions where mk_installs is not null order by mk_installs desc limit 10`),
    q<{ c: string; n: number }>(`select c, count(*)::int n from extensions, unnest(categories) c where status<>'arquivada' group by c order by n desc`),
    q<{ y: number; m: number; n: number }>(`
      with ev as (
        select mk_published_at at from extensions where mk_published_at is not null
        union all select mk_updated_at from extensions where mk_updated_at is not null and mk_updated_at <> mk_published_at
        union all select created_at from versions where source <> 'importacao')
      select extract(year from at)::int y, extract(month from at)::int m, count(*)::int n from ev where at > now() - interval '5 years' group by 1,2`),
    one<{ total: number; file: number; icon: number; readme: number; sync: number }>(`
      select count(*)::int total,
        count(*) filter (where exists(select 1 from versions v where v.extension_id=e.id))::int file,
        count(*) filter (where has_icon)::int icon,
        count(*) filter (where readme is not null and length(readme) > 200)::int readme,
        count(*) filter (where mk_version is null or mk_version = latest_version)::int sync
      from extensions e where status <> 'arquivada'`),
    q<{ id: number; status: string; via: string; created_at: string; publisher: string; name: string; display_name: string; version: string }>(`
      select j.id, j.status, j.via, j.created_at, e.publisher, e.name, e.display_name, v.version from publish_jobs j
      join extensions e on e.id=j.extension_id join versions v on v.id=j.version_id order by j.id desc limit 5`),
    one<{ started_at: string; ok: boolean; message: string }>("select started_at, ok, message from sync_runs order by id desc limit 1"),
    q<{ action: string; target: string | null; at: string; detail: { via?: string } }>("select action, target, at, detail from audit_log order by id desc limit 6"),
  ]);

  const installsSeries = series.map((s) => ({ x: s.day, y: Number(s.installs) }));
  const delta7 = installsSeries.length >= 8 ? installsSeries.at(-1)!.y - installsSeries.at(-8)!.y : null;
  const h = health!;
  const checks = [
    { l: ".vsix guardado na loja", v: h.file }, { l: "Com ícone", v: h.icon }, { l: "Com README completo", v: h.readme }, { l: "Loja igual ao Marketplace", v: h.sync },
  ];
  const score = h.total ? Math.round((checks.reduce((a, c) => a + c.v, 0) / (h.total * checks.length)) * 100) : 0;
  const years = [...new Set(heat.map((r) => r.y))].sort();
  const yRows = years.length ? years.slice(-5) : [new Date().getFullYear()];
  const heatData = yRows.map((y) => MESES.map((_, mi) => heat.find((r) => r.y === y && r.m === mi + 1)?.n ?? 0));
  const rating = k?.rating ? Number(k.rating) : 0;

  return (
    <div className="@container">
      <PageTitle title="Visão geral" sub={<>Última leitura do Marketplace {lastSync ? <b className="text-[var(--cb-text)]">{ago(lastSync.started_at)}</b> : "ainda não feita"}{lastSync && !lastSync.ok && <span className="text-[var(--cb-down)]"> (falhou: {lastSync.message})</span>}</>}>
        <SyncButton />
      </PageTitle>

      <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
        <section aria-label="Números principais" className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 @[760px]:grid-cols-4">
          <KpiTile i={0} tone="sky" label="Instalações" tip="Soma das instalações de todas as extensões no Visual Studio Marketplace." value={Number(k?.installs ?? 0)} fmt="num"
            foot={<><span>{delta7 == null ? "histórico começa hoje" : `${delta7 >= 0 ? "+" : ""}${delta7.toLocaleString("pt-BR")} em 7 dias`}</span></>}>
            <Spark values={installsSeries.slice(-14).map((p) => p.y)} />
          </KpiTile>
          <KpiTile i={1} tone="mint" label="Extensões" tip="Extensões na loja (sem as arquivadas). O anel mostra a parte publicada no Marketplace." value={k?.n ?? 0}
            foot={<span>{k?.pub ?? 0} publicadas, {k?.rasc ?? 0} rascunhos</span>}>
            <MiniRing share={(k?.pub ?? 0) / Math.max(1, k?.n ?? 1)} />
          </KpiTile>
          <KpiTile i={2} tone="lemon" label="Versões guardadas" tip="Arquivos .vsix guardados na VPS. As barras mostram envios por semana nas últimas 8 semanas." value={k?.versions ?? 0}
            foot={<span>{k?.jobs30 ?? 0} publicações em 30 dias{k?.fail30 ? `, ${k.fail30} falharam` : ""}</span>}>
            <MiniBars values={k?.byweek ?? []} />
          </KpiTile>
          <KpiTile i={3} tone="coral" label="Nota média" tip="Média ponderada pelo número de avaliações no Marketplace." value={rating} fmt="nota"
            foot={<span>{k?.rated ? `${k.rated} avaliações` : "sem avaliações ainda"}</span>}>
            <MiniRing share={rating / 5} />
          </KpiTile>
        </section>

        <Land i={1} className="cb-ocean col-span-12 flex flex-col p-5 max-sm:p-4 @[1100px]:col-span-4" label="Saúde do catálogo">
          <header className="mb-3 flex min-h-8 items-center"><h2 className="text-[15px] font-semibold">Saúde do catálogo</h2></header>
          <Gauge score={score} label="de 100" />
          <ul className="mt-5 grid gap-2 text-[13px]">
            {checks.map((c) => (
              <li key={c.l} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">{c.v === h.total ? <CheckCircle2 size={15} /> : <CircleDashed size={15} className="opacity-70" />}{c.l}</span>
                <b className="tabular-nums">{c.v}/{h.total}</b>
              </li>
            ))}
          </ul>
          <Link href="/painel/extensoes?filtro=pendencias" className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[13px] font-semibold hover:underline">Ver o que falta <ArrowRight size={14} /></Link>
        </Land>

        <Pane i={2} className="col-span-12 @[1100px]:col-span-8" title="Instalações ao longo do tempo" tip="Soma diária das instalações lidas no Marketplace. Um ponto por leitura do dia.">
          <AreaChart points={installsSeries} />
        </Pane>

        <Pane i={3} className="col-span-12 @[1100px]:col-span-7" title="Mais instaladas" action={<Link href="/painel/estatisticas" className="cb-btn cb-btn-sm cb-btn-ghost">Estatísticas <ArrowRight size={14} /></Link>}>
          {top.length ? <BarsH rows={top.map((t) => ({ label: t.display_name, value: Number(t.mk_installs), href: `/painel/extensoes/${t.publisher}.${t.name}` }))} /> : <Empty title="Sem dados do Marketplace ainda" />}
        </Pane>

        <Pane i={4} className="col-span-12 @[1100px]:col-span-5" title="Por categoria" tip="Uma extensão pode estar em mais de uma categoria.">
          {cats.length ? <Donut parts={cats.slice(0, 6).map((c) => ({ label: catLabel(c.c), value: c.n })).concat(cats.length > 6 ? [{ label: "Demais", value: cats.slice(6).reduce((a, c) => a + c.n, 0) }] : [])} center="marcações" /> : <Empty title="Sem categorias" />}
        </Pane>

        <Pane i={5} className="col-span-12 @[1100px]:col-span-6" title="Lançamentos e atualizações por mês" tip="Datas de publicação e de atualização no Marketplace, mais os envios feitos pela loja.">
          <Heatmap rows={yRows.map(String)} cols={MESES} data={heatData} unit="eventos" />
        </Pane>

        <Pane i={6} className="col-span-12 @[1100px]:col-span-6" title="Publicações recentes" action={<Link href="/painel/publicacoes" className="cb-btn cb-btn-sm cb-btn-ghost">Todas <ArrowRight size={14} /></Link>}>
          {jobs.length ? (
            <ul className="grid gap-1">
              {jobs.map((j) => (
                <li key={j.id} className="cb-row flex items-center justify-between gap-3 rounded-[12px] px-2 py-2">
                  <Link href={`/painel/extensoes/${j.publisher}.${j.name}`} className="min-w-0"><p className="truncate text-[13.5px] font-semibold">{j.display_name} <span className="cb-faint font-mono text-[12px]">{j.version}</span></p><p className="cb-faint text-[12px]">pelo {j.via === "cli" ? "terminal" : "painel"}, {ago(j.created_at)}</p></Link>
                  <Badge k={j.status} />
                </li>
              ))}
            </ul>
          ) : <Empty title="Nenhuma publicação pela loja ainda">Envie um .vsix e clique em Publicar, ou use <code>encaixe deploy</code>.</Empty>}
          {events.length > 0 && (
            <>
              <h3 className="cb-muted mb-1 mt-5 text-[12px] font-bold uppercase tracking-wide">Atividade</h3>
              <ul className="grid gap-1 text-[12.5px]">
                {events.map((ev, i) => <li key={i} className="flex justify-between gap-3"><span className="truncate"><b>{ev.action.replaceAll("_", " ")}</b> {ev.target}{ev.detail?.via === "cli" ? " (CLI)" : ""}</span><span className="cb-faint shrink-0">{ago(ev.at)}</span></li>)}
              </ul>
            </>
          )}
        </Pane>
      </div>
    </div>
  );
}
