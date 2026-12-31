"use server";
import { revalidatePath as revalidar } from "next/cache";
import { esquecerCatalogo } from "@/lib/catalog";
import { redirect } from "next/navigation";
import { confirmada, requireAdmin, audit, logout } from "@/lib/auth";
import { q, one } from "@/lib/db";
import { enqueuePublish, patConfigured } from "@/lib/publisher";
import { syncMarketplace } from "@/lib/marketplace";
import { anotarTeste, guardarPat, publicador, testarPat, voltarPat } from "@/lib/pat";
import { createToken } from "@/lib/apitoken";
import { removeVersionFile } from "@/lib/store";
import { novaVersao } from "@/lib/fonte";
import { VsixError } from "@/lib/vsix";

/** Mudou algo no painel: a loja também esquece o que tinha guardado. */
function revalidatePath(rota: string, tipo?: "layout" | "page") { esquecerCatalogo(); revalidar(rota, tipo); }

type R = { confirmar?: boolean; ok?: string; erro?: string; token?: string; job?: number } | undefined;

export async function logoutAction() {
  await logout();
  redirect("/login");
}

export async function publishAction(_: R, fd: FormData): Promise<R> {
  const a = await requireAdmin();
  const versionId = Number(fd.get("version_id"));
  if (!patConfigured()) return { erro: "O servidor está sem o token do Marketplace. Veja Conta e token." };
  const v = await one<{ extension_id: number; version: string; publisher: string; name: string }>(
    "select v.extension_id, v.version, e.publisher, e.name from versions v join extensions e on e.id=v.extension_id where v.id=$1", [versionId]);
  if (!v) return { erro: "Versão não encontrada." };
  const quando = String(fd.get("quando") || "");
  // datetime-local vem sem fuso: é horário de Brasília
  const runAt = quando ? new Date(`${quando}:00-03:00`) : null;
  if (runAt && (isNaN(+runAt) || +runAt < Date.now() || +runAt > Date.now() + 366 * 864e5)) return { erro: "Escolha um horário no futuro, dentro de um ano." };
  const job = await enqueuePublish(v.extension_id, versionId, "painel", a.id, runAt);
  await audit(a.id, runAt ? "agendar_publicacao" : "publicar", `${v.publisher}.${v.name}@${v.version}`, { trabalho: job, quando: runAt });
  revalidatePath("/painel", "layout");
  return runAt ? { ok: `${v.version} agendada para ${runAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}. Acompanhe em Publicações.` } : { ok: `${v.version} entrou na fila de publicação.`, job };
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
  if (!(await confirmada(a.session_id))) return { erro: "Confirme que é você para criar o token.", confirmar: true };
  const name = String(fd.get("name") || "").trim();
  const daysRaw = String(fd.get("days") || "");
  const days = daysRaw === "sem" ? null : Math.min(365, Math.max(1, Number(daysRaw) || 90));
  if (name.length < 2) return { erro: "Dê um nome ao token (ex.: MacBook, GitHub Actions)." };
  const scopes = ["ler", "enviar", "publicar"].filter((x) => x === "ler" || fd.get(`p_${x}`) === "on");
  const raw = await createToken(a.id, name, days, scopes);
  await audit(a.id, "criar_token", name, { dias: days, permissoes: scopes });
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
  if (!patConfigured()) return { erro: "Ainda não há token do Marketplace guardado." };
  const r = await testarPat();
  await anotarTeste(r);
  await audit(a.id, "verificar_token_marketplace", publicador(), { ok: r.ok });
  revalidatePath("/painel/conta");
  return r.ok ? { ok: r.msg } : { erro: r.msg };
}

/** Dados da conta da Microsoft. Só o endereço e a organização: senha nunca. */
export async function contaAction(_: R, fd: FormData): Promise<R> {
  const a = await requireAdmin();
  const email = String(fd.get("email") || "").trim().toLowerCase(), org = String(fd.get("organizacao") || "").trim().replace(/^https?:\/\/dev\.azure\.com\//, "").replace(/\/.*$/, ""), obs = String(fd.get("observacao") || "").trim().slice(0, 500);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erro: "Esse e-mail não parece certo." };
  if (org && !/^[A-Za-z0-9][A-Za-z0-9-]{0,48}[A-Za-z0-9]?$/.test(org)) return { erro: "A organização tem só letras, números e hífen, como aparece depois de dev.azure.com/." };
  await q("update conta_marketplace set email=$1, organizacao=$2, observacao=$3, em=now() where id=1", [email, org, obs]);
  await audit(a.id, "conta_marketplace", publicador(), { organizacao: org });
  revalidatePath("/painel/conta");
  return { ok: "Conta guardada." };
}

/** Troca o token: testa no Marketplace e só guarda se ele for aceito. */
export async function trocarPatAction(_: R, fd: FormData): Promise<R> {
  const a = await requireAdmin();
  if (!(await confirmada(a.session_id))) return { erro: "Confirme que é você para trocar o token.", confirmar: true };
  const novo = String(fd.get("token") || "").trim(), tipo = fd.get("tipo") === "uma" ? "uma" as const : "todas" as const, vence = String(fd.get("vence") || "");
  if (!/^[A-Za-z0-9_-]{40,200}$/.test(novo)) return { erro: "Isso não parece um token do Azure DevOps. Copie de novo, inteiro e sem espaços." };
  if (vence && (!/^\d{4}-\d{2}-\d{2}$/.test(vence) || isNaN(+new Date(`${vence}T12:00:00-03:00`)))) return { erro: "Data de vencimento inválida." };
  const r = await testarPat(novo);
  if (!r.ok) { await audit(a.id, "trocar_token_recusado", publicador(), { recusado: r.recusado }); return { erro: `${r.msg} O token antigo continua valendo.` }; }
  await guardarPat(novo, tipo, vence || null);
  await anotarTeste(r);
  await audit(a.id, "trocar_token_marketplace", publicador(), { tipo, vence: vence || null });
  revalidatePath("/painel", "layout");
  return { ok: "Token novo aceito e guardado cifrado. As próximas publicações já usam ele." };
}

export async function voltarPatAction(): Promise<R> {
  const a = await requireAdmin();
  if (!(await confirmada(a.session_id))) return { erro: "Confirme que é você para voltar ao token do servidor.", confirmar: true };
  await voltarPat();
  await audit(a.id, "voltar_token_servidor", publicador());
  revalidatePath("/painel", "layout");
  return { ok: "O token guardado aqui foi apagado. Volta a valer o do servidor." };
}

/** Tira da fila um trabalho que ainda não começou. */
export async function cancelJobAction(fd: FormData) {
  const a = await requireAdmin();
  const id = Number(fd.get("id"));
  const r = await one<{ id: number }>("update publish_jobs set status='cancelada', finished_at=now(), log = log || 'Cancelada antes de começar.\n' where id=$1 and status='na_fila' returning id", [id]);
  if (r) await audit(a.id, "cancelar_publicacao", `#${id}`);
  revalidatePath("/painel", "layout");
}

/** Ações em várias extensões de uma vez. */
export async function bulkAction(fd: FormData) {
  const a = await requireAdmin();
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  const op = String(fd.get("op"));
  const SQL: Record<string, string> = {
    destacar: "featured=true", tirar_destaque: "featured=false", mostrar: "visible=true", esconder: "visible=false",
    arquivar: "status='arquivada'", desarquivar: "status=case when mk_version is not null then 'publicada' else 'rascunho' end",
  };
  if (!ids.length || !SQL[op]) return;
  await q(`update extensions set ${SQL[op]}, updated_at=now() where id = any($1::int[])`, [ids]);
  await audit(a.id, `lote_${op}`, `${ids.length} extensões`, { ids });
  revalidatePath("/painel", "layout");
  revalidatePath("/", "layout");
}

/** Salva um arquivo editado como versão nova do pacote. Não publica. */
export async function novaVersaoAction(_: R, fd: FormData): Promise<R> {
  const a = await requireAdmin();
  const [id, base, rel, versao] = ["id", "base", "path", "versao"].map((k) => String(fd.get(k) || ""));
  try {
    const r = await novaVersao(id, base, rel, String(fd.get("conteudo") ?? ""), versao, a.id);
    await audit(a.id, "editar_codigo", `${id}@${versao}`, { arquivo: rel, base });
    revalidatePath("/painel", "layout");
    return { ok: `Versão ${r.version} guardada, ainda não publicada. Confira e publique na página da extensão.` };
  } catch (e) {
    if (e instanceof VsixError) return { erro: e.message };
    console.error("[encaixe] nova versão", e);
    return { erro: "Não consegui montar o pacote novo." };
  }
}

export async function closeOtherSessionsAction() {
  const a = await requireAdmin();
  await q("update sessions set revoked_at=now() where admin_id=$1 and id<>$2 and revoked_at is null", [a.id, a.session_id]);
  await audit(a.id, "encerrar_outras_sessoes");
  revalidatePath("/painel/seguranca");
}

/** Liga a extensão a um repositório. Trocar o repositório solta o número antigo. */
export async function repoAction(_: R, fd: FormData): Promise<R> {
  const a = await requireAdmin();
  const id = Number(fd.get("id")), repo = String(fd.get("repo") || "").trim().replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "");
  if (repo && !/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(repo)) return { erro: "Use o formato dono/repositorio." };
  if (repo && await one("select 1 from extensions where lower(gh_repo)=lower($1) and id<>$2", [repo, id])) return { erro: "Esse repositório já está ligado a outra extensão." };
  await q("update extensions set gh_repo_id=case when lower(gh_repo)=lower($2) then gh_repo_id end, gh_repo=$2, updated_at=now() where id=$1", [id, repo || null]);
  await audit(a.id, "ligar_repositorio", String(id), { repo });
  revalidatePath("/painel/github");
  return { ok: repo ? "Ligado." : "Desligado." };
}
