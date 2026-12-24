import { json, tokenFromRequest, unauthorized } from "@/lib/apitoken";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
/** O fluxo do GitHub avisa como terminou. Só mexe em execuções da própria extensão. */
export async function POST(req: Request) {
  const u = await tokenFromRequest(req, "ler");
  if (!u?.extensionId) return unauthorized();
  const b = await req.json().catch(() => ({})) as { execucao?: string; tentativa?: number; resultado?: string; versao?: string };
  const status = { success: "ok", failure: "falhou", cancelled: "cancelada" }[String(b.resultado)];
  if (!status || !/^\d+$/.test(String(b.execucao))) return json({ erro: "Informe execucao e resultado (success, failure ou cancelled)." }, 400);
  const versao = /^\d+\.\d+\.\d+$/.test(String(b.versao)) ? b.versao : null;
  const r = await q("update ci_runs set status=$4, version=coalesce($5, version), finished_at=now() where extension_id=$1 and run_id=$2 and attempt=$3 returning id", [u.extensionId, String(b.execucao), Number(b.tentativa) || 1, status, versao]);
  return r.length ? json({ ok: true }) : json({ erro: "Execução não encontrada." }, 404);
}
