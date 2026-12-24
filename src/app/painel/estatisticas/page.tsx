import Link from "next/link";
import { q } from "@/lib/db";
import { num } from "@/lib/format";
import { dailySeries, totalsByExtension, pct } from "@/lib/daily";
import { Delta } from "@/components/ui/analytics-bento";
import { PageTitle, Pane, AreaChart, BarsH, KpiTile, Empty } from "@/components/painel/ui";
import { SyncButton } from "@/components/painel/forms";

export const metadata = { title: "Estatísticas" };
const PER = [30, 90, 180, 365];

export default async function Estatisticas({ searchParams }: { searchParams: Promise<{ dias?: string; ext?: string }> }) {
  const sp = await searchParams;
  const dias = PER.includes(Number(sp.dias)) ? Number(sp.dias) : 90;
  const tot = await totalsByExtension();
  const ext = tot.find((t) => t.id === Number(sp.ext));
  const [serie, trend] = await Promise.all([dailySeries(dias * 2 > 400 ? dias : dias * 2, ext?.id),
    q<{ display_name: string; publisher: string; name: string; t: string }>("select display_name, publisher, name, mk_trending t from extensions where mk_trending > 0 and status<>'arquivada' order by mk_trending desc limit 8")]);
  const atual = serie.slice(-dias), antes = serie.slice(0, -dias);
  const s = (l: typeof serie, k: "installs" | "uninstalls" | "downloads" | "views") => l.reduce((a, d) => a + d[k], 0);
  // períodos longos em semanas, para a linha não virar ruído
  const passo = dias > 90 ? 7 : 1;
  const pts = (k: "installs" | "downloads" | "uninstalls" | "views") => { const out: { x: string; y: number }[] = []; for (let i = atual.length % passo; i < atual.length; i += passo) out.push({ x: `${passo > 1 ? "semana de " : ""}${atual[i].day.slice(8)}/${atual[i].day.slice(5, 7)}/${atual[i].day.slice(2, 4)}`, y: s(atual.slice(i, i + passo), k) }); return out; };
  const kpi = (l: string, k: "installs" | "uninstalls" | "downloads" | "views") => <KpiTile label={l} value={s(atual, k)} delta={antes.length === dias && k !== "uninstalls" ? pct(s(atual, k), s(antes, k)) : ""} foot={antes.length === dias ? `${num(s(antes, k))} no período anterior` : `últimos ${dias} dias`} />;
  return (
    <>
      <PageTitle title="Estatísticas" sub={ext ? `Só ${ext.display_name}.` : "Todas as extensões somadas."}><a href="/painel/api/exportar?tipo=diario" className="cb-btn">Planilha diária</a><SyncButton /></PageTitle>
      <form className="mb-4 flex flex-wrap items-center gap-2">
        <label htmlFor="e-x" className="sr-only">Extensão</label><select id="e-x" name="ext" defaultValue={ext?.id ?? ""} className="cb-input !w-auto max-w-[280px]"><option value="">Todas as extensões</option>{tot.map((t) => <option key={t.id} value={t.id}>{t.display_name}</option>)}</select>
        <label htmlFor="e-d" className="sr-only">Período</label><select id="e-d" name="dias" defaultValue={dias} className="cb-input !w-auto">{PER.map((d) => <option key={d} value={d}>{d === 365 ? "1 ano" : `${d} dias`}</option>)}</select>
        <button className="cb-btn">Aplicar</button>
      </form>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 grid grid-cols-2 gap-4 xl:grid-cols-4">{kpi("Instalações", "installs")}{kpi("Downloads do .vsix", "downloads")}{kpi("Visitas à página", "views")}{kpi("Desinstalações", "uninstalls")}</div>
        <Pane className="col-span-12" title={passo > 1 ? "Instalações por semana" : "Instalações por dia"}><AreaChart points={pts("installs")} height={290} /></Pane>
        <Pane className="col-span-12 lg:col-span-6" title="Downloads do .vsix"><AreaChart points={pts("downloads")} height={190} name="Downloads" /></Pane>
        <Pane className="col-span-12 lg:col-span-6" title="Desinstalações"><AreaChart points={pts("uninstalls")} height={190} name="Desinstalações" /></Pane>
        <Pane className="col-span-12 xl:col-span-8" title="Ranking">
          <div className="cb-scroll overflow-x-auto"><table className="cb-table min-w-[640px]">
            <thead><tr><th>Extensão</th><th className="text-right">Total</th><th className="text-right">7 dias</th><th className="text-right">30 dias</th><th className="text-right">Variação</th><th className="text-right">Remoções</th></tr></thead>
            <tbody>{[...tot].sort((a, b) => b.d30 - a.d30).map((r) => <tr key={r.id}><td><Link href={`/painel/extensoes/${r.publisher}.${r.name}`} className="hover:underline">{r.display_name}</Link></td><td className="cb-num text-right">{num(r.total)}</td><td className="cb-num text-right">{num(r.d7)}</td><td className="cb-num text-right">{num(r.d30)}</td><td className="text-right text-[12.5px]">{pct(r.d30, r.p30) ? <Delta>{pct(r.d30, r.p30)}</Delta> : <span className="cb-faint">sem base</span>}</td><td className="cb-num text-right">{num(r.un30)}</td></tr>)}</tbody>
          </table></div>
        </Pane>
        <Pane className="col-span-12 self-start xl:col-span-4" title="Em alta no Marketplace" tip="Índice semanal do próprio Marketplace: crescimento relativo ao tamanho da extensão.">
          {trend.length ? <BarsH rows={trend.map((t) => ({ label: t.display_name, value: Number(t.t) * 100, href: `/painel/extensoes/${t.publisher}.${t.name}` }))} fmt="pct" /> : <Empty title="Nenhuma em alta agora" />}
        </Pane>
      </div>
    </>
  );
}
