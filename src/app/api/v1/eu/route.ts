import { tokenFromRequest, json, unauthorized } from "@/lib/apitoken";
import { one } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const u = await tokenFromRequest(req, "ler");
  if (!u) return unauthorized();
  const a = await one<{ name: string; email: string }>("select name, email from admins where id=$1", [u.adminId]);
  return json({ nome: a?.name, email: a?.email, token: u.name, permissoes: u.scopes });
}
