import Link from "next/link";
import { q } from "@/lib/db";
import { num } from "@/lib/format";
import { PageTitle, Pane, AreaChart, BarsH, Land, Empty } from "@/components/painel/ui";
import { SyncButton } from "@/components/painel/forms";

export const metadata = { title: "Estatísticas" };

export default async function Estatisticas() {
  const [series, rank, days] = await Promise.all([
    q<{ day: string; installs: string; downloads: string }>(`select to_char(day,'DD/MM/YY') as day, sum(installs) installs, sum(downloads) downloads from stats_daily group by stats_daily.day order by stats_daily.day`),
    q<{ publisher: string; name: string; display_name: string; installs: string | null; downloads: string | null; rating: string | null; rating_count: number | null; trending: string | null; d7: string | null; d30: string | null }>(`
      select e.publisher, e.name, e.display_name, e.mk_installs installs, e.mk_downloads downloads, e.mk_rating rating, e.mk_rating_count rating_count, e.mk_trending trending,
        e.mk_installs - (select installs from stats_daily s where s.extension_id=e.id and s.day <= current_date - 7 order by s.day desc limit 1) d7,
        e.mk_installs - (select installs from stats_daily s where s.extension_id=e.id and s.day <= current_date - 30 order by s.day desc limit 1) d30
      from extensions e where e.mk_installs is not null and e.status <> 'arquivada' order by e.mk_installs desc`),
    q<{ n: number }>("select count(distinct day)::int n from stats_daily"),
  ]);
  const inst = series.map((s) => ({ x: s.day, y: Number(s.installs) }));
  const dl = series.map((s) => ({ x: s.day, y: Number(s.downloads) }));
  const trending = [...rank].filter((r) => Number(r.trending) > 0).sort((a, b) => Number(b.trending) - Number(a.trending)).slice(0, 8);
  return (
    <>
      <PageTitle title="Estatísticas" sub={`Lidas da API pública do Marketplace. ${days[0]?.n ?? 0} ${days[0]?.n === 1 ? "dia" : "dias"} de histórico guardados.`}><SyncButton /></PageTitle>
      <div className="grid grid-cols-12 gap-4">
        <Pane i={1} className="col-span-12 xl:col-span-6" title="Instalações (soma)"><AreaChart points={inst} height={230} /></Pane>
        <Pane i={2} className="col-span-12 xl:col-span-6" title="Downloads do .vsix (soma)"><AreaChart points={dl} height={230} /></Pane>
        <Pane i={3} className="col-span-12 xl:col-span-5" title="Em alta nesta semana" tip="Índice de tendência semanal do próprio Marketplace (crescimento relativo).">
          {trending.length ? <BarsH rows={trending.map((t) => ({ label: t.display_name, value: Number(t.trending) * 100, href: `/painel/extensoes/${t.publisher}.${t.name}` }))} fmt="pct" /> : <Empty title="Nenhuma em alta agora" />}
        </Pane>
        <Land i={4} className="cb-pane col-span-12 overflow-hidden xl:col-span-7" label="Ranking">
          <header className="px-5 pt-5"><h2 className="text-[15px] font-semibold">Ranking</h2><p className="cb-muted text-[12.5px]">Ganho em 7 e 30 dias aparece quando houver leitura daquela data.</p></header>
          <div className="cb-scroll mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead><tr className="cb-muted border-b border-[var(--cb-line)] text-[12px]"><th className="py-2 pl-5">#</th><th>Extensão</th><th className="text-right">Instalações</th><th className="text-right">7 dias</th><th className="text-right">30 dias</th><th className="pr-5 text-right">Nota</th></tr></thead>
              <tbody>
                {rank.map((r, i) => (
                  <tr key={r.name} className="cb-row border-b border-[var(--cb-line)] last:border-0">
                    <td className="cb-faint py-2 pl-5 tabular-nums">{i + 1}</td>
                    <td><Link href={`/painel/extensoes/${r.publisher}.${r.name}`} className="font-semibold hover:underline">{r.display_name}</Link></td>
                    <td className="text-right font-semibold tabular-nums">{num(r.installs)}</td>
                    <td className="text-right tabular-nums">{r.d7 == null ? <span className="cb-faint">-</span> : `+${num(r.d7)}`}</td>
                    <td className="text-right tabular-nums">{r.d30 == null ? <span className="cb-faint">-</span> : `+${num(r.d30)}`}</td>
                    <td className="pr-5 text-right tabular-nums">{r.rating ? `${Number(r.rating).toFixed(1).replace(".", ",")} (${r.rating_count})` : <span className="cb-faint">-</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Land>
      </div>
    </>
  );
}
