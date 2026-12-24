import "server-only";
import { q, one } from "./db";
import { syncDaily } from "./daily";

const GALLERY = "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery";

type Stat = { statisticName: string; value: number };
type GalleryExt = {
  extensionId: string; extensionName: string; displayName: string; shortDescription?: string;
  publisher: { publisherName: string };
  lastUpdated: string; publishedDate: string;
  categories?: string[]; tags?: string[];
  statistics?: Stat[];
  versions?: { version: string; lastUpdated: string }[];
};

/** Lê na API pública do Marketplace as extensões de um publisher (sem token). */
export async function fetchPublisher(publisher: string): Promise<GalleryExt[]> {
  const out: GalleryExt[] = [];
  for (let page = 1; page <= 5; page++) {
    const r = await fetch(GALLERY, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json;api-version=3.0-preview.1", "User-Agent": "encaixe/1.0" },
      // 1 versões, 4 categorias e tags, 128 links, 256 estatísticas, 512 só a última versão
      body: JSON.stringify({ filters: [{ criteria: [{ filterType: 18, value: publisher }, { filterType: 8, value: "Microsoft.VisualStudio.Code" }], pageSize: 100, pageNumber: page }], flags: 1 | 4 | 256 | 512 }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (!r.ok) throw new Error(`Marketplace respondeu ${r.status}`);
    const d = await r.json();
    const ex: GalleryExt[] = d?.results?.[0]?.extensions ?? [];
    out.push(...ex);
    if (ex.length < 100) break;
  }
  return out;
}

const stat = (e: GalleryExt, n: string) => e.statistics?.find((s) => s.statisticName === n)?.value ?? null;

let running: Promise<{ ok: boolean; found: number; message: string }> | null = null;

/** Atualiza instalações, nota e versão publicada de cada extensão, e guarda o retrato do dia. */
export function syncMarketplace(trigger: string) {
  if (running) return running;
  running = (async () => {
    const run = await one<{ id: number }>("insert into sync_runs (trigger) values ($1) returning id", [trigger]);
    try {
      const pubs = (process.env.PUBLISHERS || "EstevamSouza").split(",").map((s) => s.trim()).filter(Boolean);
      let found = 0;
      for (const p of pubs) {
        const list = await fetchPublisher(p);
        for (const e of list) {
          found++;
          const installs = stat(e, "install");
          const downloads = stat(e, "downloadCount");
          const rating = stat(e, "averagerating") ?? null;
          const ratingCount = stat(e, "ratingcount");
          const trending = stat(e, "trendingweekly");
          const v = e.versions?.[0]?.version ?? null;
          // extensão que só existe no Marketplace entra como publicada, sem .vsix guardado ainda
          const row = await one<{ id: number }>(
            `insert into extensions (publisher, name, display_name, short_description, categories, tags, status, latest_version)
             values ($1,$2,$3,$4,$5,$6,'publicada',$7)
             on conflict (publisher, name) do update set publisher = extensions.publisher
             returning id`,
            [e.publisher.publisherName, e.extensionName, e.displayName, e.shortDescription ?? null, e.categories ?? [], e.tags ?? [], v]);
          await q(
            `update extensions set mk_id=$2, mk_version=$3, mk_installs=$4, mk_downloads=$5, mk_rating=$6, mk_rating_count=$7,
               mk_trending=$8, mk_published_at=$9, mk_updated_at=$10, mk_synced_at=now(),
               status = case when status='arquivada' then status else 'publicada' end
             where id=$1`,
            [row!.id, e.extensionId, v, installs, downloads, rating, ratingCount, trending, e.publishedDate, e.lastUpdated]);
          if (v) await q("update versions set published_at = coalesce(published_at, $3) where extension_id=$1 and version=$2", [row!.id, v, e.lastUpdated]);
          await q(
            `insert into stats_daily (extension_id, day, installs, downloads, rating, rating_count)
             values ($1, (now() at time zone 'America/Sao_Paulo')::date, $2,$3,$4,$5)
             on conflict (extension_id, day) do update set installs=excluded.installs, downloads=excluded.downloads, rating=excluded.rating, rating_count=excluded.rating_count`,
            [row!.id, installs, downloads, rating, ratingCount]);
        }
      }
      const dias = await syncDaily();
      const message = `${found} extensões lidas no Marketplace${dias ? `, ${dias} registros diários` : ""}`;
      await q("update sync_runs set ok=true, found=$2, message=$3, finished_at=now() where id=$1", [run!.id, found, message]);
      return { ok: true, found, message };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await q("update sync_runs set ok=false, message=$2, finished_at=now() where id=$1", [run!.id, message.slice(0, 500)]);
      return { ok: false, found: 0, message };
    } finally {
      running = null;
    }
  })();
  return running;
}
