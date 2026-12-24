import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { q, one } from "@/lib/db";
import { catLabel } from "@/lib/catalog";
import { dailySeries, totalsByExtension, monthly, pct, lastDaily } from "@/lib/daily";
import { relatorios } from "@/lib/qualidade";
import { ago, num } from "@/lib/format";
import { AnalyticsBento } from "@/components/ui/analytics-bento";
import { Pane, PageTitle, Badge, Empty, Score, Heatmap } from "@/components/painel/ui";
import { SyncButton } from "@/components/painel/forms";

export const metadata = { title: "Visão geral" };
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const br = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const soma = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);

/** grupos de cor do mapa: junta as categorias do VS Code em famílias */
const GRUPO: Record<string, string> = { Snippets: "snip", Themes: "tema", "Programming Languages": "ling", Education: "ling", "Data Science": "ling", Debuggers: "ling", "Machine Learning": "ling", "Extension Packs": "pack" };

export default async function Overview() {
  const [d90, tot, meses, jobs, eventos, sync, dl, rel, inst, week] = await Promise.all([
    dailySeries(90), totalsByExtension(), monthly(),
    q<{ id: number; status: string; via: string; created_at: string; run_at: string | null; publisher: string; name: string; display_name: string; version: string }>(`
      select j.id, j.status, j.via, j.created_at, j.run_at, e.publisher, e.name, e.display_name, v.version from publish_jobs j
      join extensions e on e.id=j.extension_id join versions v on v.id=j.version_id order by j.id desc limit 6`),
    q<{ action: string; target: string | null; at: string; detail: { via?: string } }>("select action, target, at, detail from audit_log order by id desc limit 6"),
    one<{ started_at: string; ok: boolean; message: string }>("select started_at, ok, message from sync_runs where finished_at is not null order by id desc limit 1"),
    lastDaily(), relatorios(),
    one<{ t: string; n: number; pub: number; rating: string | null; rated: number }>(`select coalesce(sum(mk_installs),0) t, count(*)::int n, count(*) filter (where status='publicada')::int pub,
      round(sum(mk_rating*mk_rating_count)/nullif(sum(mk_rating_count),0),1) rating, coalesce(sum(mk_rating_count),0)::int rated from extensions where status<>'arquivada'`),
    q<{ w: number; m: string; n: number }>(`select extract(isodow from day)::int w, to_char(day,'YYYY-MM') m, sum(installs)::int n from daily_events where day > current_date - 365 group by 1,2`),
  ]);
  const temDiario = (dl?.n ?? 0) > 1;
  const ult = (n: number, pular = 0) => d90.slice(d90.length - n - pular, d90.length - pular);
  const i30 = soma(ult(30), (d) => d.installs), p30 = soma(ult(30, 30), (d) => d.installs);
  const [w0, w1, w2] = [ult(28), ult(28, 28), ult(28, 56)];
  const dl28 = soma(w0, (d) => d.downloads), dlp = soma(w1, (d) => d.downloads), un28 = soma(w0, (d) => d.uninstalls);
  const y12 = soma(tot, (t) => t.y), s7 = soma(tot, (t) => t.d7), s7p = soma(tot, (t) => t.p7);
  const eixo = meses.map((m) => `${MES[Number(m.ym.slice(5)) - 1]}/${m.ym.slice(2, 4)}`);
  const fechados = meses.slice(0, -1);
  const medida = (label: string, f: (m: (typeof meses)[number]) => number) => {
    const v = meses.map(f), media = soma(fechados, f) / Math.max(1, fechados.length), top = Math.max(...v);
    return {
      label, values: v,
      stats: [{ label: "Média por mês", value: media, note: `${fechados.length} meses fechados` }, { label: "Últimos 12 meses", value: soma(v, (x) => x), note: "soma" }],
      rows: [{ label: "Melhor mês", value: `${eixo[v.indexOf(top)]}: ${num(top)}` }, { label: "Mês passado", value: num(v.at(-2)) }, { label: "Este mês até ontem", value: num(v.at(-1)) }],
    };
  };
  const cats = [...tot.reduce((m, t) => { const c = m.get(t.cat) ?? [0, 0, 0]; m.set(t.cat, [c[0] + t.d7, c[1] + t.d30, c[2] + t.y]); return m; }, new Map<string, number[]>())].sort((a, b) => b[1][1] - a[1][1]).slice(0, 5);
  const piores = [...rel].sort((a, b) => a.nota - b.nota || b.alertas.length - a.alertas.length).slice(0, 6);
  const nota = rel.length ? Math.round(soma(rel, (r) => r.nota) / rel.length) : 0;
  const mesesW = [...new Set(week.map((w) => w.m))].sort().slice(-12);

  return (
    <>
      <PageTitle title="Visão geral" sub={<>{num(inst?.t)} instalações somadas em {inst?.n ?? 0} extensões, {inst?.pub ?? 0} publicadas. Leitura do Marketplace {sync ? ago(sync.started_at) : "ainda não feita"}{sync && !sync.ok && <span className="text-[var(--cb-down)]"> (falhou: {sync.message})</span>}</>}><SyncButton /></PageTitle>
      {temDiario ? (
        <AnalyticsBento credit={false}
          revenue={{ label: "Instalações em 30 dias", value: i30, delta: pct(i30, p30), note: <>Antes disso: <span className="text-foreground/80">{num(p30)}</span></>, caption: "Por dia, até ontem", series: ult(30).map((d) => ({ label: br(d.day), value: d.installs })) }}
          sessions={{ label: "Downloads do .vsix em 28 dias", value: dl28, delta: pct(dl28, dlp), note: <>{num(un28)} desinstalações no período</>, desktop: [w0, w1, w2].map((w) => w.map((d) => d.installs)), mobile: [w0, w1, w2].map((w) => w.map((d) => d.downloads)),
            ticks: w0.map((d) => br(d.day)), labels: { desktop: "Instalações", mobile: "Downloads", prior: "Dois períodos antes", current: "últimos 28 dias" } }}
          categories={{
            title: "Instalações por extensão",
            groups: [{ id: "snip", name: "Snippets", color: "#7CFF5B", ink: "dark" }, { id: "ling", name: "Linguagens e ensino", color: "#8B3DFF", ink: "light" }, { id: "pack", name: "Pacotes", color: "#FFB800", ink: "dark" }, { id: "tema", name: "Temas", color: "#FF5A1F", ink: "dark" }, { id: "outro", name: "Outros", color: "color-mix(in oklab, var(--color-muted-foreground) 45%, var(--color-muted))" }],
            periods: [{ label: "7 dias", total: s7, delta: pct(s7, s7p), compare: `${num(s7p)} na semana anterior` }, { label: "30 dias", total: i30, delta: pct(i30, p30), compare: `${num(p30)} nos 30 anteriores` }, { label: "12 meses", total: y12, delta: "", compare: "até ontem" }],
            items: tot.filter((t) => t.y > 0).map((t) => ({ name: t.display_name, group: GRUPO[t.cat] ?? "outro", values: [t.d7, t.d30, t.y], href: `/painel/extensoes/${t.publisher}.${t.name}` })),
            table: { columns: ["Categoria", "7 dias", "30 dias", "12 meses"], rows: cats.map(([c, v]) => ({ label: catLabel(c), values: v.map((x) => num(x)) })) },
          }}
          seasonality={{ title: "Mês a mês", axis: eixo, years: [medida("Instalações", (m) => m.installs), medida("Downloads", (m) => m.downloads), medida("Remoções", (m) => m.uninstalls)] }}
        />
      ) : <Empty title="Lendo o histórico do Marketplace">A primeira leitura busca um ano de dados e leva alguns segundos. Clique em Ler o Marketplace agora ou volte em um minuto.</Empty>}

      <div className="mt-4 grid grid-cols-12 gap-4">
        <Pane className="col-span-12 lg:col-span-5" title="Qualidade do catálogo" action={<Link href="/painel/qualidade" className="cb-btn cb-btn-sm">Ver tudo <ArrowRight size={13} /></Link>}>
          <p className="cb-num text-[38px] leading-none">{nota}<span className="ml-1.5 text-[14px] text-muted-foreground">de 100, na média</span></p>
          <ul className="mt-4">
            {piores.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 border-t border-border py-2.5 text-[13.5px]"><Link href={`/painel/qualidade#${r.id}`} className="min-w-0 truncate hover:underline">{r.nome}</Link><span className="flex shrink-0 items-center gap-2">{r.alertas.some((a) => a.nivel === "erro") && <Badge k="erro">alerta</Badge>}<Score v={r.nota} /></span></li>)}
          </ul>
        </Pane>
        <Pane className="col-span-12 lg:col-span-7" title="Em que dia instalam" tip="Soma das instalações por dia da semana em cada mês, no último ano.">
          <Heatmap rows={["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]} cols={mesesW.map((m) => MES[Number(m.slice(5)) - 1])} data={[1, 2, 3, 4, 5, 6, 7].map((d) => mesesW.map((m) => week.find((w) => w.w === d && w.m === m)?.n ?? 0))} unit="instalações" />
          <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4 text-[13px]">
            <div><dt className="text-muted-foreground">Nota média</dt><dd className="cb-num mt-1 text-[20px]">{inst?.rating ? inst.rating.replace(".", ",") : "sem nota"}</dd></div>
            <div><dt className="text-muted-foreground">Avaliações</dt><dd className="cb-num mt-1 text-[20px]">{inst?.rated ?? 0}</dd></div>
            <div><dt className="text-muted-foreground">Dias guardados</dt><dd className="cb-num mt-1 text-[20px]">{dl?.n ?? 0}</dd></div>
          </dl>
        </Pane>
        <Pane className="col-span-12 lg:col-span-6" title="Publicações recentes" action={<Link href="/painel/publicacoes" className="cb-btn cb-btn-sm">Todas <ArrowRight size={13} /></Link>}>
          {jobs.length ? <ul>{jobs.map((j) => <li key={j.id} className="flex items-center justify-between gap-3 border-t border-border py-2.5 text-[13.5px] first:border-0"><Link href={`/painel/publicacoes?id=${j.id}`} className="min-w-0 truncate hover:underline">{j.display_name} <span className="cb-num cb-faint text-[12px]">{j.version}</span> <span className="cb-faint text-[12px]">pelo {j.via === "github" ? "GitHub" : j.via === "cli" ? "terminal" : "painel"}, {ago(j.created_at)}</span></Link><Badge k={j.status === "na_fila" && j.run_at ? "agendada" : j.status} /></li>)}</ul>
            : <Empty title="Nenhuma publicação pela loja ainda">Envie um .vsix e clique em Publicar, ou use <code>encaixe deploy</code>.</Empty>}
        </Pane>
        <Pane className="col-span-12 lg:col-span-6" title="Atividade" action={<Link href="/painel/seguranca" className="cb-btn cb-btn-sm">Auditoria <ArrowRight size={13} /></Link>}>
          <ul>{eventos.map((ev, i) => <li key={i} className="flex justify-between gap-3 border-t border-border py-2.5 text-[13.5px] first:border-0"><span className="truncate">{ev.action.replaceAll("_", " ")} <span className="text-muted-foreground">{ev.target}{ev.detail?.via === "cli" ? " (CLI)" : ""}</span></span><span className="cb-faint shrink-0 text-[12.5px]">{ago(ev.at)}</span></li>)}</ul>
        </Pane>
      </div>
    </>
  );
}
