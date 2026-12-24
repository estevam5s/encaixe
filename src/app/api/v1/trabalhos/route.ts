import { tokenFromRequest, json, unauthorized } from "@/lib/apitoken";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const u = await tokenFromRequest(req, "ler");
  if (!u) return unauthorized();
  const rows = await q<{ id: number; status: string; via: string; created_at: string; run_at: string | null; publisher: string; name: string; version: string }>(
    `select j.id, j.status, j.via, j.created_at, j.run_at, e.publisher, e.name, v.version from publish_jobs j
      join extensions e on e.id=j.extension_id join versions v on v.id=j.version_id order by j.id desc limit 30`);
  return json({ trabalhos: rows.map((j) => ({ id: j.id, extensao: `${j.publisher}.${j.name}`, versao: j.version, status: j.status, via: j.via, criado: j.created_at, agendado: j.run_at })) });
}
