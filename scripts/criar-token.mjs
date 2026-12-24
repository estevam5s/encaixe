// Cria um token da CLI para um admin e imprime SÓ o token (para redirecionar a um arquivo).
// Uso: docker exec -e ADMIN_EMAIL=... -e TOKEN_NAME=... encaixe node scripts/criar-token.mjs > token
import { createHash, randomBytes } from "node:crypto";
import { pool, migrate } from "./_lib.mjs";
const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const name = process.env.TOKEN_NAME || "CLI";
const days = Number(process.env.TOKEN_DAYS || 90);
await migrate();
const a = (await pool.query("select id from admins where email=$1", [email])).rows[0];
if (!a) { console.error("admin não encontrado"); process.exit(1); }
const raw = `enc_${randomBytes(30).toString("base64url")}`;
await pool.query("insert into api_tokens (admin_id, name, prefix, token_hash, expires_at) values ($1,$2,$3,$4, now() + make_interval(days => $5))",
  [a.id, name, raw.slice(0, 10), createHash("sha256").update(raw).digest("hex"), days]);
process.stdout.write(raw);
await pool.end();
