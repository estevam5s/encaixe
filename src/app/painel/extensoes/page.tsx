import Link from "next/link";
import { Star, EyeOff } from "lucide-react";
import { q } from "@/lib/db";
import { compact, ago } from "@/lib/format";
import { PageTitle, Badge, Land, Empty } from "@/components/painel/ui";

export const metadata = { title: "Extensões" };

const FILTROS = [
  { k: "todas", l: "Todas" }, { k: "publicada", l: "Publicadas" }, { k: "rascunho", l: "Rascunhos" },
  { k: "pendencias", l: "Com pendências" }, { k: "arquivada", l: "Arquivadas" },
];

export default async function Extensoes({ searchParams }: { searchParams: Promise<{ q?: string; filtro?: string }> }) {
  const sp = await searchParams;
  const busca = (sp.q || "").trim().slice(0, 80);
  const filtro = FILTROS.find((f) => f.k === sp.filtro)?.k ?? "todas";
  const w: string[] = []; const p: unknown[] = [];
  if (busca) { p.push(`%${busca.toLowerCase()}%`); w.push(`(lower(display_name) like $1 or lower(name) like $1)`); }
  if (filtro === "publicada" || filtro === "rascunho" || filtro === "arquivada") { p.push(filtro); w.push(`status = $${p.length}`); }
  else w.push("status <> 'arquivada'");
  if (filtro === "pendencias") w.push(`(not has_icon or readme is null or not exists(select 1 from versions v where v.extension_id=e.id) or (mk_version is not null and mk_version <> latest_version))`);
  const rows = await q<{ id: number; publisher: string; name: string; display_name: string; status: string; latest_version: string | null; mk_version: string | null; mk_installs: string | null; mk_rating: string | null; mk_rating_count: number | null; mk_updated_at: string | null; featured: boolean; visible: boolean; files: number }>(
    `select id, publisher, name, display_name, status, latest_version, mk_version, mk_installs, mk_rating, mk_rating_count, mk_updated_at, featured, visible,
       (select count(*)::int from versions v where v.extension_id=e.id) files
     from extensions e where ${w.join(" and ")} order by coalesce(mk_installs,0) desc, display_name`, p);
  const link = (f: string) => `/painel/extensoes?filtro=${f}${busca ? `&q=${encodeURIComponent(busca)}` : ""}`;
  return (
    <>
      <PageTitle title="Extensões" sub={`${rows.length} ${rows.length === 1 ? "extensão" : "extensões"}${busca ? ` para “${busca}”` : ""}`}>
        <form className="max-sm:w-full" action="/painel/extensoes"><input type="hidden" name="filtro" value={filtro} /><label htmlFor="eq" className="sr-only">Buscar</label><input id="eq" name="q" defaultValue={busca} placeholder="Filtrar por nome" className="cb-input !w-[240px] !rounded-full max-sm:!w-full" /></form>
        <Link href="/painel/enviar" className="cb-btn cb-btn-ink">Enviar .vsix</Link>
      </PageTitle>
      <nav className="cb-noscroll mb-4 flex gap-1.5 overflow-x-auto" aria-label="Filtros">
        {FILTROS.map((f) => <Link key={f.k} href={link(f.k)} aria-current={filtro === f.k ? "page" : undefined} className={`cb-btn cb-btn-sm ${filtro === f.k ? "cb-btn-ink" : ""}`}>{f.l}</Link>)}
      </nav>
      <Land i={1} className="cb-pane overflow-hidden">
        {rows.length ? (
          <div className="cb-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[13.5px]">
              <thead><tr className="cb-muted border-b border-[var(--cb-line)] text-[12px] font-semibold"><th className="py-3 pl-5">Extensão</th><th>Status</th><th>Na loja</th><th>No Marketplace</th><th className="text-right">Instalações</th><th className="text-right">Nota</th><th className="pr-5 text-right">Atualizada</th></tr></thead>
              <tbody>
                {rows.map((e) => {
                  const out = e.mk_version && e.latest_version && e.mk_version !== e.latest_version;
                  return (
                    <tr key={e.id} className="cb-row border-b border-[var(--cb-line)] last:border-0">
                      <td className="py-2.5 pl-5">
                        <Link href={`/painel/extensoes/${e.publisher}.${e.name}`} className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/i/${e.publisher}.${e.name}/icone`} alt="" className="h-9 w-9 rounded-[10px] object-contain" loading="lazy" />
                          <span className="min-w-0"><span className="flex items-center gap-1.5 font-semibold">{e.display_name}{e.featured && <Star size={13} className="fill-current text-[var(--cb-warn)]" aria-label="Em destaque" />}{!e.visible && <EyeOff size={13} className="cb-faint" aria-label="Escondida da loja" />}</span><span className="cb-faint block font-mono text-[11.5px]">{e.publisher}.{e.name}</span></span>
                        </Link>
                      </td>
                      <td><Badge k={e.status} /></td>
                      <td className="font-mono text-[12.5px]">{e.latest_version ?? "-"}{e.files === 0 && <span className="cb-faint block font-sans text-[11px]">sem .vsix</span>}</td>
                      <td className="font-mono text-[12.5px]">{e.mk_version ?? "-"}{out && <span className="block font-sans text-[11px] font-semibold text-[var(--cb-warn)]">diferente da loja</span>}</td>
                      <td className="text-right font-semibold tabular-nums">{e.mk_installs ? compact(e.mk_installs) : "-"}</td>
                      <td className="text-right tabular-nums">{e.mk_rating ? `${Number(e.mk_rating).toFixed(1).replace(".", ",")} (${e.mk_rating_count})` : <span className="cb-faint">-</span>}</td>
                      <td className="cb-muted pr-5 text-right text-[12.5px]">{ago(e.mk_updated_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="p-5"><Empty title="Nada por aqui">Troque o filtro ou envie um .vsix.</Empty></div>}
      </Land>
    </>
  );
}
