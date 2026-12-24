import { json, createToken, auditApi } from "@/lib/apitoken";
import { conferirOidc, permissoes } from "@/lib/github";
import { one, q } from "@/lib/db";
export const dynamic = "force-dynamic";
const NAO = () => json({ erro: "Este repositório não está ligado a uma extensão da loja. Ligue em Painel > GitHub." }, 403);

/** Troca a identidade do GitHub Actions por um token que dura 30 minutos e só serve para a extensão daquele repositório. */
export async function POST(req: Request) {
  const jwt = (req.headers.get("authorization") || "").match(/^Bearer\s+(\S+)$/)?.[1];
  const c = jwt ? await conferirOidc(jwt) : null;
  if (!c) return json({ erro: "Identidade do GitHub ausente, vencida ou inválida." }, 401);
  if (!["push", "workflow_dispatch"].includes(c.event_name)) return NAO();
  const e = await one<{ id: number; publisher: string; name: string; gh_repo_id: string | null }>("select id, publisher, name, gh_repo_id from extensions where lower(gh_repo)=lower($1)", [c.repository]);
  if (!e || (e.gh_repo_id && e.gh_repo_id !== c.repository_id)) return NAO();
  // o número do repositório fica preso no primeiro acesso: um repositório recriado com o mesmo nome não entra
  if (!e.gh_repo_id) await q("update extensions set gh_repo_id=$2 where id=$1 and gh_repo_id is null", [e.id, c.repository_id]);
  const dono = await one<{ id: number }>("select id from admins order by id limit 1");
  if (!dono) return NAO();
  await q("delete from api_tokens where extension_id is not null and expires_at < now() - interval '1 day'");
  const perm = permissoes(c), nome = `GitHub ${c.repository}`;
  const token = await createToken(dono.id, nome, null, perm, { extensionId: e.id, minutos: 30 });
  const versao = c.ref.match(/^refs\/tags\/v(.+)$/)?.[1] ?? null;
  await q(`insert into ci_runs (extension_id, run_id, attempt, sha, ref, actor, version) values ($1,$2,$3,$4,$5,$6,$7)
    on conflict (extension_id, run_id, attempt) do nothing`, [e.id, c.run_id, Number(c.run_attempt) || 1, c.sha, c.ref, c.actor, versao]);
  if (perm.length > 1) await auditApi({ tokenId: 0, adminId: dono.id, name: nome, scopes: perm, extensionId: e.id }, "ci_entrar", `${e.publisher}.${e.name}`, { ref: c.ref, execucao: c.run_id }, req);
  return json({ token, extensao: `${e.publisher}.${e.name}`, permissoes: perm });
}
