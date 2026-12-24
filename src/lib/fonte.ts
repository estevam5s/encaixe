import "server-only";
import { mkdir, readFile, writeFile, rename, readdir } from "node:fs/promises";
import path from "node:path";
import { unzipSync, zipSync, strFromU8, strToU8, type Zippable } from "fflate";
import { DATA_DIR, readVsixFile, ingestVsix } from "./store";
import { VsixError, MAX_VSIX } from "./vsix";

/** Código-fonte de uma extensão. Duas origens:
 *  "pasta": a pasta original do projeto, mandada pela CLI (encaixe fonte ou encaixe deploy);
 *  "pacote": o conteúdo do .vsix publicado (pasta extension/ mais o manifesto). */
export type Origem = "pasta" | "pacote";
export type Arq = { path: string; size: number };
const SAFE = /^[A-Za-z0-9][A-Za-z0-9.-]{0,140}$/;
const LIMITE = 250 * 1024 * 1024;

const pastaZip = (id: string, v: string) => {
  if (!SAFE.test(id) || !SAFE.test(v)) throw new Error("nome inválido");
  return path.join(DATA_DIR, "fontes", id, `${v}.zip`);
};
export async function versoesComPasta(id: string): Promise<string[]> {
  if (!SAFE.test(id)) return [];
  try { return (await readdir(path.join(DATA_DIR, "fontes", id))).filter((f) => f.endsWith(".zip")).map((f) => f.slice(0, -4)); } catch { return []; }
}
async function abrir(id: string, v: string, o: Origem): Promise<Uint8Array | null> {
  if (o === "pasta") { try { return await readFile(pastaZip(id, v)); } catch { return null; } }
  return readVsixFile(id, v);
}
/** nome dentro do zip -> caminho mostrado; null some da lista */
const nome = (n: string, o: Origem) => {
  if (n.includes("..") || n.startsWith("/") || n.includes("\\")) return null;
  if (o === "pasta") return n;
  return n.startsWith("extension/") ? n.slice(10) || null : `.vsix/${n}`;
};

export async function listar(id: string, v: string, o: Origem): Promise<Arq[] | null> {
  const buf = await abrir(id, v, o);
  if (!buf) return null;
  const out: Arq[] = [];
  unzipSync(buf, { filter: (f) => { const n = nome(f.name, o); if (n && !n.endsWith("/")) out.push({ path: n, size: f.originalSize }); return false; } });
  return out.sort((a, b) => a.path.localeCompare(b.path));
}
export async function ler(id: string, v: string, o: Origem, rel: string): Promise<Uint8Array | null> {
  const buf = await abrir(id, v, o);
  if (!buf) return null;
  const f = unzipSync(buf, { filter: (x) => nome(x.name, o) === rel && x.originalSize < 12 * 1024 * 1024 });
  return Object.values(f)[0] ?? null;
}
export async function tudo(id: string, v: string, o: Origem): Promise<Record<string, Uint8Array> | null> {
  const buf = await abrir(id, v, o);
  if (!buf) return null;
  let soma = 0;
  const f = unzipSync(buf, { filter: (x) => { soma += x.originalSize; if (soma > LIMITE) throw new Error("pacote grande demais"); return nome(x.name, o) !== null; } });
  return Object.fromEntries(Object.entries(f).map(([k, d]) => [nome(k, o)!, d]));
}
/** Zip com todos os arquivos e pastas, dentro de uma pasta nome-versão. */
export async function zipar(id: string, v: string, o: Origem): Promise<Uint8Array | null> {
  const f = await tudo(id, v, o);
  if (!f) return null;
  const raiz = `${id.split(".").slice(1).join(".")}-${v}/`;
  const z: Zippable = {};
  for (const [k, d] of Object.entries(f)) z[raiz + k] = [d, { level: /\.(png|jpe?g|gif|webp|zip|vsix|woff2?)$/i.test(k) ? 0 : 6 }];
  return zipSync(z);
}

/** Pasta original vinda da CLI. Recusa segredo, .git e node_modules, para não guardar o que não é código. */
export async function guardarPasta(id: string, v: string, buf: Uint8Array) {
  if (buf.length > MAX_VSIX) throw new VsixError("Código-fonte grande demais (máximo 60 MB compactado).");
  const names: string[] = [];
  try { unzipSync(buf, { filter: (f) => { names.push(f.name); return false; } }); } catch { throw new VsixError("O código-fonte não é um zip válido."); }
  const ruim = names.find((n) => n.includes("..") || n.startsWith("/") || /(^|\/)(node_modules|\.git)\//.test(n) || /(^|\/)\.env(\.|$)(?!example)/.test(n) || /\.(pem|key|p12)$/.test(n));
  if (ruim) throw new VsixError(`O zip do código traz "${ruim}", que não deve ser enviado.`);
  if (!names.includes("package.json")) throw new VsixError("Falta o package.json na raiz do código-fonte.");
  const p = pastaZip(id, v);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p + ".tmp", buf); await rename(p + ".tmp", p);
  return names.length;
}

const TEXTO = /\.(m?[jt]sx?|cjs|json|jsonc|md|markdown|txt|ya?ml|toml|ini|css|scss|less|html?|xml|svg|py|sh|bat|ps1|c|h|cpp|hpp|cs|java|go|rs|rb|php|sql|vsixmanifest|tmLanguage|code-snippets|snippets?|editorconfig|gitignore|vscodeignore|npmrc|prettierrc|eslintrc|map|df|graphql)$/i;
export const ehTexto = (p: string, d?: Uint8Array) => TEXTO.test(p) || (d ? !d.subarray(0, 2000).includes(0) : /(^|\/)(license|dockerfile|makefile|readme|\.[a-z]+rc|\.vscodeignore|\.gitignore)$/i.test(p));

export type Achado = { path: string; line: number; text: string };
export async function buscarNoCodigo(id: string, v: string, o: Origem, termo: string): Promise<Achado[]> {
  const f = await tudo(id, v, o); if (!f) return [];
  const t = termo.toLowerCase(), out: Achado[] = [];
  for (const [p, d] of Object.entries(f)) {
    if (!ehTexto(p, d) || d.length > 2_000_000) continue;
    const ls = strFromU8(d).split("\n");
    for (let i = 0; i < ls.length && out.length < 200; i++) if (ls[i].toLowerCase().includes(t)) out.push({ path: p, line: i + 1, text: ls[i].trim().slice(0, 220) });
    if (out.length >= 200) break;
  }
  return out;
}

export type Dif = { path: string; tipo: "novo" | "apagado" | "mudou"; antes: number; depois: number };
export async function comparar(id: string, a: string, b: string): Promise<Dif[]> {
  const [x, y] = [await tudo(id, a, "pacote"), await tudo(id, b, "pacote")];
  if (!x || !y) return [];
  const out: Dif[] = [];
  for (const p of new Set([...Object.keys(x), ...Object.keys(y)])) {
    if (!y[p]) out.push({ path: p, tipo: "apagado", antes: x[p].length, depois: 0 });
    else if (!x[p]) out.push({ path: p, tipo: "novo", antes: 0, depois: y[p].length });
    else if (Buffer.compare(Buffer.from(x[p]), Buffer.from(y[p]))) out.push({ path: p, tipo: "mudou", antes: x[p].length, depois: y[p].length });
  }
  return out.sort((m, n) => m.path.localeCompare(n.path));
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Edita um arquivo de texto do pacote e guarda o resultado como versão nova (sem publicar). */
export async function novaVersao(id: string, base: string, rel: string, conteudo: string, versao: string, adminId: number) {
  const buf = await readVsixFile(id, base);
  if (!buf) throw new VsixError("O .vsix da versão de base não está guardado.");
  if (!/^\d+\.\d+\.\d+$/.test(versao)) throw new VsixError("Use uma versão no formato 1.2.3.");
  const f = unzipSync(buf);
  const alvo = `extension/${rel}`;
  if (!f[alvo] || !ehTexto(rel, f[alvo])) throw new VsixError("Só dá para editar arquivo de texto que já existe no pacote.");
  f[alvo] = strToU8(conteudo);
  let pkg: Record<string, unknown>;
  try { pkg = JSON.parse(strFromU8(f["extension/package.json"])); } catch { throw new VsixError("O package.json ficou com JSON inválido."); }
  const [pub, ...n] = id.split(".");
  if (String(pkg.publisher).toLowerCase() !== pub.toLowerCase() || pkg.name !== n.join(".")) throw new VsixError("O publisher e o name do package.json não podem mudar.");
  pkg.version = versao;
  f["extension/package.json"] = strToU8(JSON.stringify(pkg, null, 2) + "\n");
  let m = strFromU8(f["extension.vsixmanifest"]);
  m = m.replace(/(<Identity\b[^>]*\bVersion=")[^"]*(")/, (_, a: string, b: string) => a + versao + b);
  if (typeof pkg.displayName === "string") m = m.replace(/(<DisplayName>)[\s\S]*?(<\/DisplayName>)/, (_, a: string, b: string) => a + xml(pkg.displayName as string) + b);
  if (typeof pkg.description === "string") m = m.replace(/(<Description\b[^>]*>)[\s\S]*?(<\/Description>)/, (_, a: string, b: string) => a + xml(pkg.description as string) + b);
  if (!m.includes(`Version="${versao}"`)) throw new VsixError("Não consegui atualizar o manifesto do pacote.");
  f["extension.vsixmanifest"] = strToU8(m);
  return ingestVsix(zipSync(f, { level: 6 }), "painel", adminId);
}
