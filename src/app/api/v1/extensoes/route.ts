import { tokenFromRequest, json, unauthorized } from "@/lib/apitoken";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const u = await tokenFromRequest(req, "ler");
  if (!u) return unauthorized();
  const rows = await q<{ publisher: string; name: string; display_name: string; latest_version: string | null; mk_version: string | null; mk_installs: string | null; status: string }>(
    "select publisher, name, display_name, latest_version, mk_version, mk_installs, status from extensions order by coalesce(mk_installs,0) desc, name");
  return json({ extensoes: rows.map((e) => ({ id: `${e.publisher}.${e.name}`, nome: e.display_name, versao: e.latest_version, versao_marketplace: e.mk_version, instalacoes: e.mk_installs == null ? null : Number(e.mk_installs), status: e.status })) });
}
