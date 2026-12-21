"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { spawnSync } from "node:child_process";
import { requireAdmin, audit, logout } from "@/lib/auth";
import { q, one } from "@/lib/db";
import { enqueuePublish, patConfigured } from "@/lib/publisher";
import { syncMarketplace } from "@/lib/marketplace";
import { createToken } from "@/lib/apitoken";
import { removeVersionFile } from "@/lib/store";

type R = { ok?: string; erro?: string; token?: string; job?: number } | undefined;

export async function logoutAction() {
  await logout();
  redirect("/login");
}

export async function publishAction(_: R, fd: FormData): Promise<R> {
  const a = await requireAdmin();
  const versionId = Number(fd.get("version_id"));
  if (!patConfigured()) return { erro: "O servidor está sem o token do Marketplace (VSCE_PAT). Veja Configurações." };
  const v = await one<{ extension_id: number; version: string; publisher: string; name: string }>(
    "select v.extension_id, v.version, e.publisher, e.name from versions v join extensions e on e.id=v.extension_id where v.id=$1", [versionId]);
  if (!v) return { erro: "Versão não encontrada." };
  const job = await enqueuePublish(v.extension_id, versionId, "painel", a.id);
  await audit(a.id, "publicar", `${v.publisher}.${v.name}@${v.version}`, { trabalho: job });
  revalidatePath("/painel", "layout");
  return { ok: `${v.version} entrou na fila de publicação.`, job };
}

export async function flagsAction(fd: FormData) {
  const a = await requireAdmin();
  const id = Number(fd.get("id"));
  const field = String(fd.get("field"));
  const value = String(fd.get("value"));
  if (field === "featured" || field === "visible") await q(`update extensions set ${field}=$2, updated_at=now() where id=$1`, [id, value === "true"]);
  else if (field === "status" && ["rascunho", "publicada", "arquivada"].includes(value)) await q("update extensions set status=$2, updated_at=now() where id=$1", [id, value]);
  else return;
  await audit(a.id, "alterar_extensao", String(id), { [field]: value });
  revalidatePath("/painel", "layout");
  revalidatePath("/", "layout");
}

export async function saveMetaAction(_: R, fd: FormData): Promise<R> {
  const a = await requireAdmin();
  const id = Number(fd.get("id"));
  const display = String(fd.get("display_name") || "").trim().slice(0, 200);
  const desc = String(fd.get("short_description") || "").trim().slice(0, 1000);
  const notes = String(fd.get("notes") || "").trim().slice(0, 4000);
  const tags = String(fd.get("tags") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30);
  if (!display) return { erro: "O nome não pode ficar vazio." };
  await q("update extensions set display_name=$2, short_description=$3, notes=$4, tags=$5, updated_at=now() where id=$1", [id, display, desc || null, notes || null, tags]);
  await audit(a.id, "editar_extensao", String(id), { campos: ["display_name", "short_description", "notes", "tags"] });
  revalidatePath("/painel", "layout");
  revalidatePath("/", "layout");
  return { ok: "Salvo. Vale para a loja; o próximo .vsix enviado traz nome e descrição do package.json de novo." };
}

export async function deleteVersionAction(fd: FormData) {
  const a = await requireAdmin();
  const vid = Number(fd.get("version_id"));
  const v = await one<{ id: number; version: string; published_at: string | null; extension_id: number; publisher: string; name: string; latest_version: string }>(
    "select v.id, v.version, v.published_at, v.extension_id, e.publisher, e.name, e.latest_version from versions v join extensions e on e.id=v.extension_id where v.id=$1", [vid]);
  if (!v || v.published_at) return; // versão publicada fica guardada como histórico
  await q("delete from versions where id=$1", [vid]);
  await removeVersionFile(`${v.publisher}.${v.name}`, v.version);
  if (v.latest_version === v.version) {
    const prev = await one<{ version: string }>("select version from versions where extension_id=$1 order by created_at desc limit 1", [v.extension_id]);
    await q("update extensions set latest_version=$2 where id=$1", [v.extension_id, prev?.version ?? null]);
  }
  await audit(a.id, "apagar_versao", `${v.publisher}.${v.name}@${v.version}`);
  revalidatePath("/painel", "layout");
}

export async function syncAction(): Promise<R> {
  const a = await requireAdmin();
  const r = await syncMarketplace("manual");
  await audit(a.id, "ler_marketplace", undefined, { ok: r.ok, achadas: r.found });
  revalidatePath("/painel", "layout");
  revalidatePath("/", "layout");
  return r.ok ? { ok: r.message } : { erro: `Falhou: ${r.message}` };
}

export async function createTokenAction(_: R, fd: FormData): Promise<R> {
  const a = await requireAdmin();
  const name = String(fd.get("name") || "").trim();
  const daysRaw = String(fd.get("days") || "");
  const days = daysRaw === "sem" ? null : Math.min(365, Math.max(1, Number(daysRaw) || 90));
  if (name.length < 2) return { erro: "Dê um nome ao token (ex.: MacBook, GitHub Actions)." };
  const raw = await createToken(a.id, name, days);
  await audit(a.id, "criar_token", name, { dias: days });
  revalidatePath("/painel/tokens");
  return { ok: "Token criado. Copie agora: ele não aparece de novo.", token: raw };
}

export async function revokeTokenAction(fd: FormData) {
  const a = await requireAdmin();
  const id = Number(fd.get("id"));
  await q("update api_tokens set revoked_at=now() where id=$1 and revoked_at is null", [id]);
  await audit(a.id, "revogar_token", String(id));
  revalidatePath("/painel/tokens");
}

export async function revokeSessionAction(fd: FormData) {
  const a = await requireAdmin();
  const id = Number(fd.get("id"));
  await q("update sessions set revoked_at=now() where id=$1 and revoked_at is null", [id]);
  await audit(a.id, "encerrar_sessao", String(id));
  revalidatePath("/painel/seguranca");
}

export async function verifyPatAction(): Promise<R> {
  const a = await requireAdmin();
  if (!patConfigured()) return { erro: "VSCE_PAT não está configurado no servidor." };
  const pub = (process.env.PUBLISHERS || "EstevamSouza").split(",")[0].trim();
  const r = spawnSync(/*turbopackIgnore: true*/ process.env.VSCE_BIN || "vsce", ["verify-pat", pub], { env: { PATH: process.env.PATH, HOME: "/tmp", VSCE_PAT: process.env.VSCE_PAT } as unknown as NodeJS.ProcessEnv, encoding: "utf8", timeout: 60_000 });
  const ok = r.status === 0;
  await audit(a.id, "verificar_token_marketplace", pub, { ok });
  return ok ? { ok: `Token do Marketplace válido para o publisher ${pub}.` } : { erro: "O Marketplace recusou o token (vencido ou sem escopo Marketplace: Manage). Gere outro no Azure DevOps." };
}
