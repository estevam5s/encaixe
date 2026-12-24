import { currentAdmin, audit } from "@/lib/auth";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
const SQL: Record<string, string> = {
  extensoes: `select publisher||'.'||name id, display_name nome, status, latest_version versao_loja, mk_version versao_marketplace, mk_installs instalacoes, mk_downloads downloads, mk_rating nota, mk_rating_count avaliacoes, array_to_string(categories,', ') categorias, array_to_string(tags,', ') tags, repository repositorio, license licenca, mk_published_at publicada_em, mk_updated_at atualizada_em from extensions order by mk_installs desc nulls last`,
  diario: `select to_char(d.day,'YYYY-MM-DD') dia, e.publisher||'.'||e.name extensao, d.installs instalacoes, d.uninstalls desinstalacoes, d.downloads, d.views visitas from daily_events d join extensions e on e.id=d.extension_id order by d.day desc, 2`,
  publicacoes: `select j.id, e.publisher||'.'||e.name extensao, v.version versao, j.status, j.via, j.created_at criada, j.run_at agendada, j.finished_at terminada from publish_jobs j join extensions e on e.id=j.extension_id join versions v on v.id=j.version_id order by j.id desc`,
  auditoria: `select l.at quando, a.name quem, l.action acao, l.target alvo, l.ip from audit_log l left join admins a on a.id=l.admin_id order by l.id desc limit 5000`,
};
// célula que começa com = + - @ vira fórmula na planilha: ganha um apóstrofo
const cel = (v: unknown) => { let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v); if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
export async function GET(req: Request) {
  const a = await currentAdmin();
  if (!a) return new Response("sessão expirada", { status: 401 });
  const u = new URL(req.url).searchParams, t = u.get("tipo") ?? "", js = u.get("f") === "json";
  if (!Object.hasOwn(SQL, t)) return new Response("tipo desconhecido", { status: 400 });
  const r = await q(SQL[t]);
  await audit(a.id, "exportar", t, { linhas: r.length });
  const h = { "content-disposition": `attachment; filename="encaixe-${t}-${new Date().toISOString().slice(0, 10)}.${js ? "json" : "csv"}"`, "cache-control": "no-store" };
  if (js) return new Response(JSON.stringify(r, null, 2), { headers: { ...h, "content-type": "application/json; charset=utf-8" } });
  const cols = Object.keys(r[0] ?? {});
  return new Response("\ufeff" + [cols.join(";"), ...r.map((x) => cols.map((c) => cel(x[c])).join(";"))].join("\r\n"), { headers: { ...h, "content-type": "text/csv; charset=utf-8" } });
}
