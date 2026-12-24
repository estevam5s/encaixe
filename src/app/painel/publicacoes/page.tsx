import Link from "next/link";
import { q, one } from "@/lib/db";
import { dateTime, ago } from "@/lib/format";
import { PageTitle, Badge, Land, Empty, Pane } from "@/components/painel/ui";
import { cancelJobAction } from "../actions";
import { LiveLog } from "@/components/painel/livelog";

export const metadata = { title: "Publicações" };

export default async function Publicacoes({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const rows = await q<{ id: number; status: string; via: string; created_at: string; run_at: string | null; started_at: string | null; finished_at: string | null; publisher: string; name: string; display_name: string; version: string; who: string | null }>(`
    select j.id, j.status, j.via, j.created_at, j.run_at, j.started_at, j.finished_at, e.publisher, e.name, e.display_name, v.version, a.name who
    from publish_jobs j join extensions e on e.id=j.extension_id join versions v on v.id=j.version_id left join admins a on a.id=j.requested_by
    order by j.id desc limit 100`);
  const selId = Number(id) || rows[0]?.id;
  const sel = selId ? await one<{ id: number; status: string; log: string; display_name: string; version: string }>(
    "select j.id, j.status, j.log, e.display_name, v.version from publish_jobs j join extensions e on e.id=j.extension_id join versions v on v.id=j.version_id where j.id=$1", [selId]) : null;
  const ok = rows.filter((r) => r.status === "publicada").length, fail = rows.filter((r) => r.status === "falhou").length;
  return (
    <>
      <PageTitle title="Publicações" sub={`${rows.length} trabalhos: ${ok} publicados, ${fail} com falha`}><a href="/painel/api/exportar?tipo=publicacoes" className="cb-btn">Planilha</a><Link href="/painel/enviar" className="cb-btn cb-btn-ink">Enviar .vsix</Link></PageTitle>
      <div className="grid grid-cols-12 gap-4">
        <Land i={1} className="cb-pane col-span-12 overflow-hidden xl:col-span-7">
          {rows.length ? (
            <ul className="divide-y divide-[var(--cb-line)]">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center pr-4">
                  <Link href={`/painel/publicacoes?id=${r.id}`} scroll={false} className={`cb-row flex min-w-0 flex-1 items-center justify-between gap-3 px-5 py-3 ${r.id === selId ? "bg-[var(--cb-surface-2)]" : ""}`}>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium">#{r.id} {r.display_name} <span className="cb-faint font-mono text-[12px]">{r.version}</span></span>
                      <span className="cb-faint block text-[12px]">{r.who ?? "?"} pelo {r.via === "github" ? "GitHub" : r.via === "cli" ? "terminal" : "painel"}, {dateTime(r.created_at)}{r.finished_at && r.started_at ? `, levou ${Math.max(1, Math.round((+new Date(r.finished_at) - +new Date(r.started_at)) / 1000))} s` : ""}</span>
                    </span>
                    <Badge k={r.status === "na_fila" && r.run_at ? "agendada" : r.status}>{r.status === "na_fila" && r.run_at ? `agendada para ${dateTime(r.run_at)}` : undefined}</Badge>
                  </Link>
                  {r.status === "na_fila" && <form action={cancelJobAction}><input type="hidden" name="id" value={r.id} /><button className="cb-btn cb-btn-sm cb-btn-red">Cancelar</button></form>}
                </li>
              ))}
            </ul>
          ) : <div className="p-5"><Empty title="Nenhuma publicação ainda">Os trabalhos aparecem aqui quando você publica pelo painel ou pela CLI.</Empty></div>}
        </Land>
        <Pane i={2} className="col-span-12 xl:col-span-5" title={sel ? `Log do #${sel.id}: ${sel.display_name} ${sel.version}` : "Log"}>
          {sel ? <LiveLog id={sel.id} initial={{ status: sel.status, log: sel.log }} /> : <Empty title="Escolha um trabalho" />}
          <p className="cb-faint mt-3 text-[12px]">Os logs passam por um filtro que troca qualquer token por [token]. Atualizado {ago(new Date())}.</p>
        </Pane>
      </div>
    </>
  );
}
