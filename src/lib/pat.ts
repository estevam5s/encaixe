import "server-only";
import { spawn } from "node:child_process";
import { one, q } from "./db";
import { decrypt, encrypt } from "./crypto";

/** Token do Marketplace: vale o que foi trocado pelo painel; sem ele, o VSCE_PAT do .env. */
const g = globalThis as unknown as { __encPat?: string | null };
export type Conta = { email: string; organizacao: string; observacao: string; token_fim: string | null; tipo: "todas" | "uma"; criado_em: string | null; vence_em: string | null; trocado_em: string | null; testado_em: string | null; teste_ok: boolean | null; teste_msg: string | null };

export const publicador = () => (process.env.PUBLISHERS || "EstevamSouza").split(",")[0].trim();
export const pat = () => g.__encPat || process.env.VSCE_PAT || "";
export const origemDoPat = (): "painel" | "servidor" | null => (g.__encPat ? "painel" : (process.env.VSCE_PAT || "").length > 20 ? "servidor" : null);

/** Lê o token guardado. Roda ao iniciar e depois de cada troca. */
export async function carregarPat() {
  const r = await one<{ token_enc: string | null }>("select token_enc from conta_marketplace where id=1");
  try { g.__encPat = r?.token_enc ? decrypt(r.token_enc) : null; } catch { g.__encPat = null; console.error("[encaixe] token guardado não abre com a chave atual; usando o do .env"); }
}

/** Tira cor de terminal, o token e qualquer sequência longa que pareça segredo. */
export function limpar(s: string, segredo = pat()) {
  let out = s.replace(/\x1b\[[0-9;]*m/g, "");
  if (segredo) out = out.split(segredo).join("[token]");
  return out.replace(/[A-Za-z0-9]{52,}/g, "[oculto]");
}

/** Pergunta ao Marketplace se o token publica no publicador. Tenta de novo quando o serviço responde com página de erro. */
export async function testarPat(token = pat()): Promise<{ ok: boolean; recusado: boolean; msg: string }> {
  for (let i = 0; i < 3; i++) {
    const r = await new Promise<{ code: number; out: string }>((resolve) => {
      const p = spawn(/*turbopackIgnore: true*/ process.env.VSCE_BIN || "vsce", ["verify-pat", publicador()], { env: { PATH: process.env.PATH, HOME: "/tmp", VSCE_PAT: token, NODE_NO_WARNINGS: "1" } as unknown as NodeJS.ProcessEnv, stdio: ["ignore", "pipe", "pipe"] });
      let out = ""; const add = (b: Buffer) => { out = (out + b).slice(-8000); };
      p.stdout.on("data", add); p.stderr.on("data", add);
      const t = setTimeout(() => p.kill("SIGKILL"), 40_000);
      p.on("error", () => { clearTimeout(t); resolve({ code: 127, out: "vsce ausente" }); });
      p.on("close", (c) => { clearTimeout(t); resolve({ code: c ?? 1, out }); });
    });
    if (r.code === 0) return { ok: true, recusado: false, msg: `O Marketplace aceitou o token para o publicador ${publicador()}.` };
    if (/40[13]|not authorized|unauthorized|access denied|expired|invalid.*token/i.test(r.out) && !/<html/i.test(r.out)) return { ok: false, recusado: true, msg: "O Marketplace recusou o token: vencido, apagado ou sem a permissão Marketplace, Manage." };
    if (i < 2) await new Promise((f) => setTimeout(f, 2500));
  }
  return { ok: false, recusado: false, msg: "O Marketplace não respondeu direito agora. Isso não quer dizer que o token está ruim: teste de novo em alguns minutos." };
}

export async function lerConta(): Promise<Conta> {
  return (await one<Conta>("select email, organizacao, observacao, token_fim, tipo, criado_em::text, vence_em::text, trocado_em::text, testado_em::text, teste_ok, teste_msg from conta_marketplace where id=1"))!;
}
export async function anotarTeste(r: { ok: boolean; recusado: boolean; msg: string }) {
  await q("update conta_marketplace set testado_em=now(), teste_ok=$1, teste_msg=$2 where id=1", [r.ok ? true : r.recusado ? false : null, r.msg]);
}
export async function guardarPat(token: string, tipo: "todas" | "uma", vence: string | null) {
  await q("update conta_marketplace set token_enc=$1, token_fim=$2, tipo=$3, vence_em=$4, criado_em=current_date, trocado_em=now(), em=now() where id=1", [encrypt(token), token.slice(-4), tipo, vence]);
  await carregarPat();
}
export async function voltarPat() {
  await q("update conta_marketplace set token_enc=null, token_fim=null, trocado_em=now(), criado_em=null, vence_em=null, testado_em=null, teste_ok=null, teste_msg=null, em=now() where id=1");
  await carregarPat();
}
