import Link from "next/link";
import { Star, EyeOff } from "lucide-react";
import { q } from "@/lib/db";
import { compact, ago } from "@/lib/format";
import { PageTitle, Badge, Land, Empty } from "@/components/painel/ui";
import { Marcar } from "@/components/painel/lote";
import { bulkAction } from "../actions";

export const metadata = { title: "Extensões" };

const FILTROS = [
  { k: "todas", l: "Todas" }, { k: "publicada", l: "Publicadas" }, { k: "rascunho", l: "Rascunhos" },
  { k: "pendencias", l: "Com pendências" }, { k: "arquivada", l: "Arquivadas" },
];

const ORDEM: Record<string, string> = { instalacoes: "coalesce(mk_installs,0) desc", mes: "d30 desc", nome: "lower(display_name)", atualizada: "mk_updated_at desc nulls last", nota: "mk_rating desc nulls last" };
const ORDEM_TXT = { instalacoes: "Mais instaladas", mes: "Mais no mês", nome: "Nome", atualizada: "Atualizadas", nota: "Nota" } as Record<string, string>;

export default async function Extensoes({ searchParams }: { searchParams: Promise<{ q?: string; filtro?: string; ordem?: string }> }) {
  const sp = await searchParams;
  const busca = (sp.q || "").trim().slice(0, 80);
  const filtro = FILTROS.find((f) => f.k === sp.filtro)?.k ?? "todas";
  const ordem = Object.hasOwn(ORDEM, sp.ordem ?? "") ? sp.ordem! : "instalacoes";
  const w: string[] = []; const p: unknown[] = [];
  if (busca) { p.push(`%${busca.toLowerCase()}%`); w.push(`(lower(display_name) like $1 or lower(name) like $1)`); }
  if (filtro === "publicada" || filtro === "rascunho" || filtro === "arquivada") { p.push(filtro); w.push(`status = $${p.length}`); }
  else w.push("status <> 'arquivada'");
  if (filtro === "pendencias") w.push(`(not has_icon or readme is null or not exists(select 1 from versions v where v.extension_id=e.id) or (mk_version is not null and mk_version <> latest_version))`);
  const rows = await q<{ id: number; publisher: string; name: string; display_name: string; status: string; latest_version: string | null; mk_version: string | null; mk_installs: string | null; mk_rating: string | null; mk_rating_count: number | null; mk_updated_at: string | null; featured: boolean; visible: boolean; files: number; d30: number }>(
    `select id, publisher, name, display_name, status, latest_version, mk_version, mk_installs, mk_rating, mk_rating_count, mk_updated_at, featured, visible,
       (select count(*)::int from versions v where v.extension_id=e.id) files,
       (select coalesce(sum(installs),0)::int from daily_events d where d.extension_id=e.id and d.day > current_date - 31 and d.day < current_date) d30
     from extensions e where ${w.join(" and ")} order by ${ORDEM[ordem]}, display_name`, p);
  const link = (f: string, o = ordem) => `/painel/extensoes?filtro=${f}&ordem=${o}${busca ? `&q=${encodeURIComponent(busca)}` : ""}`;
  return (
    <>
      <PageTitle title="Extensões" sub={`${rows.length} ${rows.length === 1 ? "extensão" : "extensões"}${busca ? ` para “${busca}”` : ""}`}>
        <form className="max-sm:w-full" action="/painel/extensoes"><input type="hidden" name="filtro" value={filtro} /><label htmlFor="eq" className="sr-only">Buscar</label><input id="eq" name="q" defaultValue={busca} placeholder="Filtrar por nome" className="cb-input !w-[240px] max-sm:!w-full" /></form>
        <a href="/painel/api/exportar?tipo=extensoes" className="cb-btn">Planilha</a>
        <Link href="/painel/enviar" className="cb-btn cb-btn-ink">Enviar .vsix</Link>
      </PageTitle>
      <nav className="cb-noscroll mb-4 flex gap-1.5 overflow-x-auto" aria-label="Filtros">
        {FILTROS.map((f) => <Link key={f.k} href={link(f.k)} aria-current={filtro === f.k ? "page" : undefined} className={`cb-btn cb-btn-sm ${filtro === f.k ? "cb-btn-ink" : ""}`}>{f.l}</Link>)}
        <span className="ml-auto flex gap-1.5">{Object.entries(ORDEM_TXT).map(([k, l]) => <Link key={k} href={link(filtro, k)} className={`cb-btn cb-btn-sm cb-btn-ghost ${ordem === k ? "!bg-muted !text-foreground" : ""}`}>{l}</Link>)}</span>
      </nav>
      <form action={bulkAction}>
      <Marcar />
      <Land i={1} className="cb-pane overflow-hidden px-5 py-2">
        {rows.length ? (
          <div className="cb-scroll overflow-x-auto">
            <table className="cb-table min-w-[940px]">
              <thead><tr><th className="w-8"><span className="sr-only">Marcar</span></th><th>Extensão</th><th>Status</th><th>Na loja</th><th>No Marketplace</th><th className="text-right">Instalações</th><th className="text-right">Em 30 dias</th><th className="text-right">Nota</th><th className="text-right">Atualizada</th></tr></thead>
              <tbody>
                {rows.map((e) => {
                  const out = e.mk_version && e.latest_version && e.mk_version !== e.latest_version;
                  return (
                    <tr key={e.id} className="cb-row">
                      <td><input type="checkbox" name="ids" value={e.id} aria-label={`Marcar ${e.display_name}`} className="size-4 accent-[var(--cb-primary)]" /></td>
                      <td>
                        <Link href={`/painel/extensoes/${e.publisher}.${e.name}`} className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/i/${e.publisher}.${e.name}/icone`} alt="" className="h-9 w-9 rounded-[10px] object-contain" loading="lazy" />
                          <span className="min-w-0"><span className="flex items-center gap-1.5 font-medium">{e.display_name}{e.featured && <Star size={13} className="fill-current text-[var(--cb-warn)]" aria-label="Em destaque" />}{!e.visible && <EyeOff size={13} className="cb-faint" aria-label="Escondida da loja" />}</span><span className="cb-faint block font-mono text-[11.5px]">{e.publisher}.{e.name}</span></span>
                        </Link>
                      </td>
                      <td><Badge k={e.status} /></td>
                      <td className="font-mono text-[12.5px]">{e.latest_version ?? "-"}{e.files === 0 && <span className="cb-faint block font-sans text-[11px]">sem .vsix</span>}</td>
                      <td className="font-mono text-[12.5px]">{e.mk_version ?? "-"}{out && <span className="block font-sans text-[11px] font-semibold text-[var(--cb-warn)]">diferente da loja</span>}</td>
                      <td className="cb-num text-right">{e.mk_installs ? compact(e.mk_installs) : "-"}</td>
                      <td className="cb-num text-right">{e.d30}</td>
                      <td className="text-right tabular-nums">{e.mk_rating ? `${Number(e.mk_rating).toFixed(1).replace(".", ",")} (${e.mk_rating_count})` : <span className="cb-faint">-</span>}</td>
                      <td className="cb-muted text-right text-[12.5px]">{ago(e.mk_updated_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="p-5"><Empty title="Nada por aqui">Troque o filtro ou envie um .vsix.</Empty></div>}
      </Land>
      </form>
    </>
  );
}
