import { tokenFromRequest, json, unauthorized } from "@/lib/apitoken";
import { one } from "@/lib/db";
import { parseId, versionsOf } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await tokenFromRequest(req, "ler");
  if (!u) return unauthorized();
  const p = parseId((await params).id);
  const e = p && await one<{ id: number; publisher: string; name: string; display_name: string; short_description: string | null; status: string; latest_version: string | null; mk_version: string | null; mk_installs: string | null; mk_rating: string | null }>(
    "select id, publisher, name, display_name, short_description, status, latest_version, mk_version, mk_installs, mk_rating from extensions where lower(publisher)=lower($1) and name=$2", p);
  if (!e) return json({ erro: "Extensão não encontrada na loja." }, 404);
  const vs = await versionsOf(e.id);
  const base = process.env.APP_URL || "https://lojaextensoes.sysresearch.com.br";
  return json({
    id: `${e.publisher}.${e.name}`, nome: e.display_name, descricao: e.short_description, status: e.status, versao: e.latest_version,
    versao_marketplace: e.mk_version, instalacoes: e.mk_installs == null ? null : Number(e.mk_installs), nota: e.mk_rating, pagina: `${base}/itens/${e.publisher}.${e.name}`,
    versoes: vs.map((v) => ({ versao: v.version, tamanho: Number(v.size_bytes), sha256: v.sha256, publicada: !!v.published_at, enviada: v.created_at, origem: v.source })),
  });
}
