import { tokenFromRequest, json, unauthorized } from "@/lib/apitoken";
import { one } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await tokenFromRequest(req, "ler");
  if (!u) return unauthorized();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return json({ erro: "id inválido" }, 400);
  const j = await one<{ id: number; status: string; log: string; via: string; created_at: string; run_at: string | null; finished_at: string | null; publisher: string; name: string; version: string }>(
    `select j.id, j.status, j.log, j.via, j.created_at, j.run_at, j.finished_at, e.publisher, e.name, v.version from publish_jobs j
      join extensions e on e.id=j.extension_id join versions v on v.id=j.version_id where j.id=$1`, [id]);
  if (!j) return json({ erro: "Trabalho não encontrado." }, 404);
  return json({ id: j.id, extensao: `${j.publisher}.${j.name}`, versao: j.version, status: j.status, via: j.via, log: j.log, criado: j.created_at, agendado: j.run_at, terminado: j.finished_at });
}
