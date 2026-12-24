import "server-only";
import { mkdir, readFile, writeFile, rename, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { q, one } from "./db";
import { readVsix, extId, cmpVersion, VsixError, type VsixInfo } from "./vsix";

export const DATA_DIR = process.env.DATA_DIR || "/data";
const SAFE = /^[A-Za-z0-9][A-Za-z0-9.-]{0,140}$/;

function vsixPath(id: string, version: string) {
  if (!SAFE.test(id) || !SAFE.test(version)) throw new Error("nome inválido");
  return path.join(DATA_DIR, "vsix", id, `${id}-${version}.vsix`);
}
function iconPath(id: string) {
  if (!SAFE.test(id)) throw new Error("nome inválido");
  return path.join(DATA_DIR, "icones", `${id}.img`);
}

export async function readVsixFile(id: string, version: string): Promise<Buffer | null> {
  try { return await readFile(vsixPath(id, version)); } catch { return null; }
}
export async function vsixFilePath(id: string, version: string) {
  const p = vsixPath(id, version);
  try { await stat(p); return p; } catch { return null; }
}
export async function readIcon(id: string): Promise<Buffer | null> {
  try { return await readFile(iconPath(id)); } catch { return null; }
}

export type IngestResult = { extensionId: number; versionId: number; id: string; version: string; created: boolean; repeated: boolean; info: VsixInfo };

/**
 * Guarda um .vsix: valida, grava o arquivo, atualiza a extensão (cria se for nova) e registra a versão.
 * Versão repetida com o mesmo conteúdo é aceita sem mudança; com conteúdo diferente é recusada.
 */
export async function ingestVsix(buf: Uint8Array, source: "painel" | "cli" | "importacao" | "github", adminId: number | null, soExtensao: number | null = null): Promise<IngestResult> {
  const info = readVsix(buf);
  const allowed = (process.env.PUBLISHERS || "EstevamSouza").split(",").map((s) => s.trim().toLowerCase());
  if (!allowed.includes(info.publisher.toLowerCase())) throw new VsixError(`Publisher "${info.publisher}" não é seu. Permitidos: ${allowed.join(", ")}.`);

  const existing = await one<{ id: number; publisher: string; latest_version: string | null }>("select id, publisher, latest_version from extensions where lower(publisher)=lower($1) and name=$2", [info.publisher, info.name]);
  if (soExtensao != null && existing?.id !== soExtensao) throw new VsixError("Este token só vale para a extensão do próprio repositório.");
  // o Marketplace não diferencia maiúsculas no publisher; o caminho do arquivo usa sempre a grafia já registrada
  if (existing) info.publisher = existing.publisher;
  const id = extId(info.publisher, info.name);
  if (existing) {
    const v = await one<{ id: number; sha256: string }>("select id, sha256 from versions where extension_id=$1 and version=$2", [existing.id, info.version]);
    if (v) {
      if (v.sha256 === info.sha256) return { extensionId: existing.id, versionId: v.id, id, version: info.version, created: false, repeated: true, info };
      throw new VsixError(`A versão ${info.version} já existe com outro conteúdo. Suba o número da versão no package.json.`);
    }
  }

  const file = vsixPath(id, info.version);
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, buf);
  await rename(tmp, file);

  const isNewest = !existing?.latest_version || cmpVersion(info.version, existing.latest_version) >= 0;
  if (info.icon && isNewest) {
    await mkdir(path.join(DATA_DIR, "icones"), { recursive: true });
    await writeFile(iconPath(id), info.icon);
  }

  let extensionId = existing?.id;
  const meta = [info.displayName, info.description, info.categories, info.tags, info.repository, info.homepage, info.license,
    info.engine, info.version, !!info.icon, info.readme, info.changelog, JSON.stringify(info.contributes)];
  if (!extensionId) {
    const r = await one<{ id: number }>(
      `insert into extensions (publisher, name, display_name, short_description, categories, tags, repository, homepage, license,
         engine, latest_version, has_icon, readme, changelog, contributes)
       values ($14,$15,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id`, [...meta, info.publisher, info.name]);
    extensionId = r!.id;
  } else if (isNewest) {
    await q(
      `update extensions set display_name=$1, short_description=$2, categories=$3, tags=$4, repository=$5, homepage=$6, license=$7,
         engine=$8, latest_version=$9, has_icon=$10 or has_icon, readme=$11, changelog=$12, contributes=$13, updated_at=now() where id=$14`,
      [...meta, extensionId]);
  }
  const ver = await one<{ id: number }>(
    `insert into versions (extension_id, version, file_name, size_bytes, sha256, engine, file_count, manifest, source, uploaded_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
    [extensionId, info.version, path.basename(file), info.size, info.sha256, info.engine, info.fileCount,
      JSON.stringify({ main: info.packageJson.main ?? null, activationEvents: info.packageJson.activationEvents ?? [], categories: info.categories, contributes: info.contributes }),
      source, adminId]);
  return { extensionId: extensionId!, versionId: ver!.id, id, version: info.version, created: !existing, repeated: false, info };
}

export async function removeVersionFile(id: string, version: string) {
  try { await unlink(vsixPath(id, version)); } catch { /* já não existe */ }
}
