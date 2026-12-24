import { tokenFromRequest, json, unauthorized, auditApi } from "@/lib/apitoken";
import { one } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await tokenFromRequest(req, "publicar"); if (!u) return unauthorized();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return json({ erro: "id inválido" }, 400);
  const r = await one<{ id: number }>("update publish_jobs set status='cancelada', finished_at=now(), log = log || 'Cancelada antes de começar.\n' where id=$1 and status='na_fila' and ($2::int is null or extension_id=$2) returning id", [id, u.extensionId]);
  if (!r) return json({ erro: "Esse trabalho não existe ou já começou." }, 409);
  await auditApi(u, "cancelar_publicacao", `#${id}`, {}, req);
  return json({ ok: true });
}
