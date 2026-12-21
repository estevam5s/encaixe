import "server-only";
import { q, one } from "./db";
import { sha256, token } from "./crypto";

export type TokenUser = { tokenId: number; adminId: number; name: string; scopes: string[] };

/** Cria um token da CLI. O valor só é devolvido aqui; no banco fica o hash. */
export async function createToken(adminId: number, name: string, days: number | null) {
  const raw = `enc_${token(30)}`;
  await q(
    `insert into api_tokens (admin_id, name, prefix, token_hash, expires_at) values ($1,$2,$3,$4, case when $5::int is null then null else now() + make_interval(days => $5::int) end)`,
    [adminId, name.slice(0, 80), raw.slice(0, 10), sha256(raw), days]);
  return raw;
}

/** Lê "Authorization: Bearer enc_..." e confere o token. */
export async function tokenFromRequest(req: Request, scope: "ler" | "enviar" | "publicar"): Promise<TokenUser | null> {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(enc_[A-Za-z0-9_-]{20,80})$/);
  if (!m) return null;
  const t = await one<{ id: number; admin_id: number; name: string; scopes: string[] }>(
    `select id, admin_id, name, scopes from api_tokens
      where token_hash=$1 and revoked_at is null and (expires_at is null or expires_at > now())`, [sha256(m[1])]);
  if (!t || !t.scopes.includes(scope)) return null;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
  await q("update api_tokens set last_used_at=now(), last_used_ip=$2 where id=$1", [t.id, ip]);
  return { tokenId: t.id, adminId: t.admin_id, name: t.name, scopes: t.scopes };
}

export async function auditApi(u: TokenUser, action: string, target: string, detail: object, req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
  await q("insert into audit_log (admin_id, action, target, detail, ip) values ($1,$2,$3,$4,$5)",
    [u.adminId, action, target, JSON.stringify({ ...detail, via: "cli", token: u.name }), ip]);
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
export const unauthorized = () => json({ erro: "Token ausente, inválido, vencido ou sem permissão. Crie um em Painel > CLI e tokens." }, 401);
