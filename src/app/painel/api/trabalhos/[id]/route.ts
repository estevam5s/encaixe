import { currentAdmin } from "@/lib/auth";
import { one } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentAdmin())) return Response.json({ erro: "sessão" }, { status: 401 });
  const id = Number((await params).id);
  const j = await one("select id, status, log, started_at, finished_at from publish_jobs where id=$1", [id]);
  return j ? Response.json(j, { headers: { "cache-control": "no-store" } }) : Response.json({ erro: "não encontrado" }, { status: 404 });
}
