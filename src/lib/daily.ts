import "server-only";
import { q, one } from "./db";

/** Um dia de uma extensão, como o Marketplace mostra para o dono do publisher. */
type Daily = { version?: string; statisticDate: string; counts?: { installCount?: number; uninstallCount?: number; webDownloadCount?: number; webPageViews?: number } };

async function fetchDaily(publisher: string, name: string, days: number): Promise<Daily[]> {
  const auth = "Basic " + Buffer.from(":" + (process.env.VSCE_PAT ?? "")).toString("base64");
  const r = await fetch(`https://marketplace.visualstudio.com/_apis/gallery/publishers/${encodeURIComponent(publisher)}/extensions/${encodeURIComponent(name)}/stats?days=${days}&api-version=7.1-preview.1`,
    { headers: { authorization: auth, accept: "application/json", "user-agent": "encaixe/1.1" }, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!r.ok) throw new Error(`Marketplace respondeu ${r.status} nas estatísticas diárias`);
  return (await r.json())?.dailyStats ?? [];
}

/** Guarda instalações, desinstalações, downloads e visitas por dia. A primeira leitura busca um ano; as outras, 20 dias. */
export async function syncDaily(): Promise<number> {
  if ((process.env.VSCE_PAT || "").length < 20) return 0;
  const exts = await q<{ id: number; publisher: string; name: string; has: boolean }>(
    "select id, publisher, name, exists(select 1 from daily_events d where d.extension_id=e.id) has from extensions e where mk_id is not null");
  let rows = 0;
  for (let i = 0; i < exts.length; i += 4) {
    await Promise.all(exts.slice(i, i + 4).map(async (e) => {
      try {
        const list = await fetchDaily(e.publisher, e.name, e.has ? 20 : 400);
        const m = new Map<string, [number, number, number, number]>();
        for (const d of list) {
          const k = d.statisticDate.slice(0, 10), c = d.counts ?? {}, v = m.get(k) ?? [0, 0, 0, 0];
          m.set(k, [v[0] + (c.installCount ?? 0), v[1] + (c.uninstallCount ?? 0), v[2] + (c.webDownloadCount ?? 0), v[3] + (c.webPageViews ?? 0)]);
        }
        if (!m.size) return;
        const ds = [...m.keys()], v = [...m.values()];
        await q(`insert into daily_events (extension_id, day, installs, uninstalls, downloads, views)
                 select $1, * from unnest($2::date[], $3::int[], $4::int[], $5::int[], $6::int[])
                 on conflict (extension_id, day) do update set installs=excluded.installs, uninstalls=excluded.uninstalls, downloads=excluded.downloads, views=excluded.views`,
          [e.id, ds, v.map((x) => x[0]), v.map((x) => x[1]), v.map((x) => x[2]), v.map((x) => x[3])]);
        rows += ds.length;
      } catch (err) { console.error("[encaixe] diário", e.name, err instanceof Error ? err.message : err); }
    }));
  }
  return rows;
}

const HOJE = "(now() at time zone 'America/Sao_Paulo')::date";
export type DayRow = { day: string; installs: number; uninstalls: number; downloads: number; views: number };

/** Série diária completa (com zeros), do publisher inteiro ou de uma extensão. */
export async function dailySeries(days: number, extensionId?: number) {
  return q<DayRow>(`select to_char(d,'YYYY-MM-DD') as day, coalesce(sum(e.installs),0)::int installs, coalesce(sum(e.uninstalls),0)::int uninstalls,
      coalesce(sum(e.downloads),0)::int downloads, coalesce(sum(e.views),0)::int views
    from generate_series(${HOJE} - $1::int, ${HOJE} - 1, interval '1 day') d
    left join daily_events e on e.day = d::date and ($2::int is null or e.extension_id = $2)
    group by d order by d`, [days, extensionId ?? null]);
}

export type ExtTotals = { id: number; publisher: string; name: string; display_name: string; cat: string; total: number; d7: number; p7: number; d30: number; p30: number; y: number; views30: number; un30: number };
export async function totalsByExtension() {
  return q<ExtTotals>(`select e.id, e.publisher, e.name, e.display_name, coalesce(e.categories[1],'Other') cat, coalesce(e.mk_installs,0)::int total,
      coalesce(sum(d.installs) filter (where d.day >= ${HOJE}-7 and d.day < ${HOJE}),0)::int d7,
      coalesce(sum(d.installs) filter (where d.day >= ${HOJE}-14 and d.day < ${HOJE}-7),0)::int p7,
      coalesce(sum(d.installs) filter (where d.day >= ${HOJE}-30 and d.day < ${HOJE}),0)::int d30,
      coalesce(sum(d.installs) filter (where d.day >= ${HOJE}-60 and d.day < ${HOJE}-30),0)::int p30,
      coalesce(sum(d.installs) filter (where d.day >= ${HOJE}-365 and d.day < ${HOJE}),0)::int y,
      coalesce(sum(d.views) filter (where d.day >= ${HOJE}-30 and d.day < ${HOJE}),0)::int views30,
      coalesce(sum(d.uninstalls) filter (where d.day >= ${HOJE}-30 and d.day < ${HOJE}),0)::int un30
    from extensions e left join daily_events d on d.extension_id=e.id where e.status <> 'arquivada' group by e.id order by total desc`);
}

export async function monthly(extensionId?: number) {
  return q<{ ym: string; installs: number; uninstalls: number; downloads: number; views: number }>(`
    select to_char(m,'YYYY-MM') ym, coalesce(sum(d.installs),0)::int installs, coalesce(sum(d.uninstalls),0)::int uninstalls, coalesce(sum(d.downloads),0)::int downloads, coalesce(sum(d.views),0)::int views
    from generate_series(date_trunc('month', ${HOJE}) - interval '11 months', date_trunc('month', ${HOJE}), interval '1 month') m
    left join daily_events d on date_trunc('month', d.day) = m and ($1::int is null or d.extension_id=$1) group by m order by m`, [extensionId ?? null]);
}

export const lastDaily = () => one<{ d: string | null; n: number }>("select to_char(max(day),'DD/MM/YYYY') d, count(distinct day)::int n from daily_events");
/** "12,5%" com sinal; vazio quando não há base de comparação. */
export const pct = (a: number, b: number) => (b > 0 && a !== b ? `${a >= b ? "" : "-"}${Math.abs(((a - b) / b) * 100).toFixed(1).replace(".", ",")}%` : "");
