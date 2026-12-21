import { tokenFromRequest, json, unauthorized, auditApi } from "@/lib/apitoken";
import { one } from "@/lib/db";
import { parseId } from "@/lib/catalog";
import { enqueuePublish, patConfigured } from "@/lib/publisher";
export const dynamic = "force-dynamic";
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await tokenFromRequest(req, "publicar");
  if (!u) return unauthorized();
  if (!patConfigured()) return json({ erro: "O servidor está sem o token do Marketplace (VSCE_PAT)." }, 503);
  const p = parseId((await params).id);
  if (!p) return json({ erro: "Identificador inválido. Use publisher.nome." }, 400);
  let body: { versao?: string | null } = {};
  try { body = await req.json(); } catch { /* sem corpo */ }
  const row = await one<{ eid: number; vid: number; publisher: string; name: string; version: string }>(
    `select e.id eid, v.id vid, e.publisher, e.name, v.version from extensions e join versions v on v.extension_id=e.id
      where lower(e.publisher)=lower($1) and e.name=$2 and ($3::text is null or v.version=$3)
      order by (v.version = e.latest_version) desc, v.created_at desc limit 1`, [p[0], p[1], body.versao ?? null]);
  if (!row) return json({ erro: body.versao ? `A versão ${body.versao} não está na loja. Envie o .vsix antes.` : "Essa extensão não tem .vsix na loja. Envie antes com encaixe enviar." }, 404);
  const job = await enqueuePublish(row.eid, row.vid, "cli", u.adminId);
  await auditApi(u, "publicar", `${row.publisher}.${row.name}@${row.version}`, { trabalho: job }, req);
  return json({ trabalho: job, extensao: `${row.publisher}.${row.name}`, versao: row.version }, 202);
}
