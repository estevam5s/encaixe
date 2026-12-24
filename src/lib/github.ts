import "server-only";
import { createPublicKey, verify, type webcrypto } from "node:crypto";

const EMISSOR = "https://token.actions.githubusercontent.com";
export const PUBLICO = "encaixe";
export type Claims = { repository: string; repository_id: string; ref: string; sha: string; run_id: string; run_attempt: string; event_name: string; actor: string; exp: number; nbf?: number; iss: string; aud: string | string[] };

type Chave = webcrypto.JsonWebKey & { kid: string };
let chaves: { em: number; lista: Chave[] } = { em: 0, lista: [] };
async function chave(kid: string): Promise<Chave | undefined> {
  const achou = chaves.lista.find((k) => k.kid === kid);
  // relê as chaves a cada hora, ou se aparecer uma nova (no máximo uma vez por minuto)
  if (Date.now() - chaves.em > (achou ? 3600e3 : 60e3)) {
    const r = await fetch(`${EMISSOR}/.well-known/jwks`, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (r.ok) chaves = { em: Date.now(), lista: (await r.json()).keys };
  }
  return chaves.lista.find((k) => k.kid === kid);
}

/** Confere a identidade que o GitHub Actions assina para cada execução. Devolve null se algo não bater. */
export async function conferirOidc(jwt: string): Promise<Claims | null> {
  const [h, p, s, extra] = jwt.split(".");
  if (!h || !p || !s || extra !== undefined || jwt.length > 8000) return null;
  try {
    const cab = JSON.parse(Buffer.from(h, "base64url").toString()), c = JSON.parse(Buffer.from(p, "base64url").toString()) as Claims;
    if (cab.alg !== "RS256" || typeof cab.kid !== "string" || c.iss !== EMISSOR || c.aud !== PUBLICO) return null;
    const agora = Date.now() / 1000;
    if (!(c.exp > agora - 30) || (c.nbf && c.nbf > agora + 60)) return null;
    const k = await chave(cab.kid);
    if (!k || !verify("RSA-SHA256", Buffer.from(`${h}.${p}`), createPublicKey({ key: k, format: "jwk" }), Buffer.from(s, "base64url"))) return null;
    return c;
  } catch { return null; }
}

/** Só tag vX.Y.Z criada por push pode publicar. O resto só lê e registra a execução. */
export const permissoes = (c: Claims) => (c.event_name === "push" && /^refs\/tags\/v\d+\.\d+\.\d+$/.test(c.ref) ? ["ler", "enviar", "publicar"] : ["ler"]);
