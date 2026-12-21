import "server-only";
import { unzipSync, strFromU8 } from "fflate";
import { createHash } from "node:crypto";

export type VsixInfo = {
  publisher: string;
  name: string;
  version: string;
  displayName: string;
  description: string;
  categories: string[];
  tags: string[];
  repository: string | null;
  homepage: string | null;
  license: string | null;
  engine: string | null;
  readme: string | null;
  changelog: string | null;
  icon: Uint8Array | null;
  iconPath: string | null;
  contributes: Record<string, number>;
  fileCount: number;
  sha256: string;
  size: number;
  packageJson: Record<string, unknown>;
};

export class VsixError extends Error {}

const NAME_RE = /^[a-z0-9][a-z0-9-]{0,62}$/i;
const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
export const MAX_VSIX = 60 * 1024 * 1024;

function repoUrl(r: unknown): string | null {
  if (!r) return null;
  const u = typeof r === "string" ? r : typeof r === "object" && r && "url" in r ? String((r as { url: unknown }).url) : "";
  const clean = u.replace(/^git\+/, "").replace(/\.git$/, "");
  return /^https?:\/\//.test(clean) ? clean : null;
}

/** Lê um .vsix (zip) e devolve o que a loja precisa. Recusa arquivo que não seja extensão do VS Code. */
export function readVsix(buf: Uint8Array): VsixInfo {
  if (buf.length < 100 || buf.length > MAX_VSIX) throw new VsixError("Tamanho inválido para um .vsix (máximo 60 MB).");
  if (!(buf[0] === 0x50 && buf[1] === 0x4b)) throw new VsixError("O arquivo não é um .vsix (zip).");
  let files: Record<string, Uint8Array>;
  try {
    const wanted = /^(extension\/package\.json|extension\.vsixmanifest|\[Content_Types\]\.xml|extension\/(readme|changelog)(\.md|\.txt)?|extension\/.+\.(png|jpg|jpeg|svg))$/i;
    let count = 0;
    files = unzipSync(buf, { filter: (f) => { count++; return wanted.test(f.name) && f.originalSize < 8 * 1024 * 1024; } });
    (files as unknown as { __count: number }).__count = count;
  } catch {
    throw new VsixError("Não consegui abrir o zip do .vsix.");
  }
  const pkgRaw = files["extension/package.json"];
  if (!pkgRaw || !files["extension.vsixmanifest"]) throw new VsixError("Falta extension/package.json ou extension.vsixmanifest: não é um .vsix válido.");
  let pkg: Record<string, unknown>;
  try { pkg = JSON.parse(strFromU8(pkgRaw)); } catch { throw new VsixError("package.json da extensão está corrompido."); }
  const publisher = String(pkg.publisher || "");
  const name = String(pkg.name || "");
  const version = String(pkg.version || "");
  if (!NAME_RE.test(publisher) || !NAME_RE.test(name)) throw new VsixError("publisher ou name inválido no package.json.");
  if (!VERSION_RE.test(version)) throw new VsixError(`Versão inválida: ${version}`);
  const engines = (pkg.engines || {}) as Record<string, string>;
  if (!engines.vscode) throw new VsixError("O package.json não declara engines.vscode: não é extensão do VS Code.");

  const find = (re: RegExp) => Object.keys(files).find((k) => re.test(k));
  const readmeKey = find(/^extension\/readme(\.md|\.txt)?$/i);
  const changelogKey = find(/^extension\/changelog(\.md|\.txt)?$/i);
  const iconRel = typeof pkg.icon === "string" ? pkg.icon.replace(/^\.?\//, "") : null;
  const iconBuf = iconRel ? files[`extension/${iconRel}`] ?? null : null;

  const contrib = (pkg.contributes || {}) as Record<string, unknown>;
  const contributes: Record<string, number> = {};
  for (const [k, v] of Object.entries(contrib)) {
    if (Array.isArray(v)) contributes[k] = v.length;
    else if (v && typeof v === "object") contributes[k] = "properties" in (v as object) ? Object.keys((v as { properties: object }).properties || {}).length : Object.keys(v as object).length;
  }
  const packs = Array.isArray(pkg.extensionPack) ? pkg.extensionPack.length : 0;
  if (packs) contributes.extensionPack = packs;

  return {
    publisher, name, version,
    displayName: String(pkg.displayName || name).slice(0, 200),
    description: String(pkg.description || "").slice(0, 1000),
    categories: Array.isArray(pkg.categories) ? pkg.categories.map(String).slice(0, 10) : [],
    tags: Array.isArray(pkg.keywords) ? pkg.keywords.map(String).slice(0, 30) : [],
    repository: repoUrl(pkg.repository),
    homepage: typeof pkg.homepage === "string" && /^https?:\/\//.test(pkg.homepage) ? pkg.homepage : null,
    license: typeof pkg.license === "string" ? pkg.license.slice(0, 60) : null,
    engine: engines.vscode,
    readme: readmeKey ? strFromU8(files[readmeKey]).slice(0, 400_000) : null,
    changelog: changelogKey ? strFromU8(files[changelogKey]).slice(0, 200_000) : null,
    icon: iconBuf,
    iconPath: iconRel,
    contributes,
    fileCount: (files as unknown as { __count: number }).__count,
    sha256: createHash("sha256").update(buf).digest("hex"),
    size: buf.length,
    packageJson: pkg,
  };
}

/** Lê um arquivo de dentro da pasta extension/ do .vsix (imagens do README). */
export function readVsixAsset(buf: Uint8Array, rel: string): Uint8Array | null {
  const target = `extension/${rel.replace(/^\.?\//, "")}`;
  if (target.includes("..")) return null;
  try {
    const f = unzipSync(buf, { filter: (x) => x.name === target });
    return f[target] ?? null;
  } catch { return null; }
}

export const extId = (publisher: string, name: string) => `${publisher}.${name}`;

export function cmpVersion(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  const pb = b.split(/[.-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i], y = pb[i];
    if (x === undefined) return i >= 3 ? 1 : -1;
    if (y === undefined) return i >= 3 ? -1 : 1;
    if (x === y) continue;
    if (typeof x === "number" && typeof y === "number") return x - y;
    return String(x) < String(y) ? -1 : 1;
  }
  return 0;
}
