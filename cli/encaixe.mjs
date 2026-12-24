#!/usr/bin/env node
// encaixe: CLI da loja Encaixe (https://lojaextensoes.sysresearch.com.br)
// Envia, publica e acompanha extensões do VS Code pelo terminal. Precisa de Node 18 ou mais novo. Sem dependências.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync, statSync, readdirSync, chmodSync, realpathSync, renameSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { deflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline";

const VERSION = "2.0.0";
const CONF_DIR = path.join(process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config"), "encaixe");
const CONF = path.join(CONF_DIR, "config.json");
const DEFAULT_URL = "https://lojaextensoes.sysresearch.com.br";

const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (n) => (s) => (tty ? `\x1b[${n}m${s}\x1b[0m` : String(s));
const bold = c(1), dim = c(2), red = c(31), green = c(32), yellow = c(33), coral = c("38;5;209");

function loadConf() {
  let f = {};
  try { f = JSON.parse(readFileSync(CONF, "utf8")); } catch { /* sem config */ }
  return { url: (process.env.ENCAIXE_URL || f.url || DEFAULT_URL).replace(/\/$/, ""), token: process.env.ENCAIXE_TOKEN || f.token || "" };
}
function saveConf(conf) {
  mkdirSync(CONF_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(CONF, JSON.stringify(conf, null, 2), { mode: 0o600 });
  try { chmodSync(CONF, 0o600); } catch { /* windows */ }
}

function die(msg, code = 1) { console.error(red("erro: ") + msg); process.exit(code); }

async function api(method, p, { body, headers = {}, auth = true } = {}) {
  const conf = loadConf();
  if (auth && !conf.token) die(`sem token. Rode ${bold("encaixe login")} (crie o token no painel, em CLI e tokens).`);
  let r;
  try {
    r = await fetch(conf.url + p, { method, body, headers: { "user-agent": `encaixe-cli/${VERSION}`, ...(auth ? { authorization: `Bearer ${conf.token}` } : {}), ...headers } });
  } catch (e) { die(`não consegui falar com ${conf.url}: ${e.cause?.code || e.message}`); }
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = { erro: text.slice(0, 300) }; }
  if (!r.ok) die(`${data.erro || r.statusText} ${dim(`(HTTP ${r.status})`)}`);
  return data;
}

// opções que não levam valor; as outras exigem um
const LIGA = new Set(["json", "sem-esperar", "sem-codigo", "pacote", "help", "version", "testar"]);
const VALOR = new Set(["url", "token", "versao", "em", "saida"]);
function args(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h") out.flags.help = true;
    else if (a === "-v") out.flags.version = true;
    else if (a.startsWith("--")) {
      const eq = a.indexOf("="), k = a.slice(2, eq < 0 ? undefined : eq);
      if (LIGA.has(k)) out.flags[k] = true;
      else if (VALOR.has(k)) {
        const v = eq < 0 ? argv[++i] : a.slice(eq + 1);
        if (!v || (eq < 0 && v.startsWith("--"))) die(`--${k} precisa de um valor`);
        out.flags[k] = v;
      } else die(`opção desconhecida: ${a}. Rode encaixe --help`);
    } else out._.push(a);
  }
  return out;
}

/** Pergunta sem mostrar o que é digitado. Com a entrada vindo de um pipe, lê o pipe. */
function askHidden(q) {
  if (!process.stdin.isTTY) return Promise.resolve(readFileSync(0, "utf8").trim());
  return new Promise((resolve) => {
    process.stdout.write(q);
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = () => {};
    rl.question("", (a) => { rl.close(); process.stdout.write("\n"); resolve(a.trim()); });
  });
}

// ---- zip (só o necessário, sem dependências) ----
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let x = n; for (let k = 0; k < 8; k++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1; return x >>> 0; });
const crc32 = (b) => { let x = 0xffffffff; for (const v of b) x = CRC[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
function zipar(files) {
  const parts = [], dir = []; let off = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), d = deflateRawSync(data), h = Buffer.alloc(30), e = Buffer.alloc(46), crc = crc32(data);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x21, 12);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); h.copy(e, 6, 4, 30); e.writeUInt32LE(off, 42);
    parts.push(h, n, d); dir.push(e, n); off += 30 + n.length + d.length;
  }
  const cd = Buffer.concat(dir), fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(files.length, 8); fim.writeUInt16LE(files.length, 10); fim.writeUInt32LE(cd.length, 12); fim.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, fim]);
}
function nomesDoZip(b) {
  let f = b.length - 22; while (f >= 0 && b.readUInt32LE(f) !== 0x06054b50) f--;
  if (f < 0) die("o .vsix não é um zip válido");
  const out = []; let p = b.readUInt32LE(f + 16);
  for (let i = 0, n = b.readUInt16LE(f + 10); i < n && b.readUInt32LE(p) === 0x02014b50; i++) { const l = b.readUInt16LE(p + 28); out.push(b.toString("utf8", p + 46, p + 46 + l)); p += 46 + l + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32); }
  return out;
}
const SEGREDO = /(^|\/)(\.env(?!\.example$)[^/]*|\.npmrc|[^/]+\.(pem|key|p12|pfx))$/;
/** Arquivos do projeto que valem como código-fonte: sem .git, node_modules, segredos, lixo do macOS e .vsix. */
function arquivos(dir, base = "") {
  const out = [];
  for (const d of readdirSync(path.join(dir, base), { withFileTypes: true })) {
    const rel = base ? `${base}/${d.name}` : d.name;
    if (d.name.startsWith("._") || d.name === ".DS_Store" || SEGREDO.test(rel)) continue;
    if (d.isDirectory()) { if (![".git", "node_modules", ".vscode-test", "__MACOSX"].includes(d.name)) out.push(...arquivos(dir, rel)); }
    else if (d.isFile() && !d.name.endsWith(".vsix")) out.push([rel, readFileSync(path.join(dir, rel))]);
  }
  return out;
}
function lerPkg(dir) {
  const f = path.join(dir, "package.json");
  if (!existsSync(f)) die(`${dir} não tem package.json`);
  try { return JSON.parse(readFileSync(f, "utf8")); } catch (e) { die(`package.json inválido: ${e.message}`); }
}

const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const pad = (s, n) => String(s ?? "").padEnd(n).slice(0, n);
const STATUS = { na_fila: yellow("na fila"), publicando: yellow("publicando"), publicada: green("publicada"), falhou: red("falhou"), cancelada: dim("cancelada") };

/** Aceita um .vsix pronto ou uma pasta (empacotada com vsce numa pasta temporária). */
function findVsix(target) {
  const p = path.resolve(target || ".");
  if (!existsSync(p)) die(`não achei ${p}`);
  let file = p, dir = null;
  if (statSync(p).isDirectory()) {
    dir = p;
    const pkg = lerPkg(p);
    for (const k of ["name", "version", "publisher"]) if (!pkg[k]) die(`falta "${k}" no package.json`);
    console.log(dim(`empacotando ${pkg.publisher}.${pkg.name} ${pkg.version} com vsce...`));
    file = path.join(mkdtempSync(path.join(tmpdir(), "encaixe-")), `${pkg.name}-${pkg.version}.vsix`);
    const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["-y", "@vscode/vsce@3", "package", "-o", file], { cwd: p, stdio: "inherit", shell: process.platform === "win32", env: { ...process.env, COPYFILE_DISABLE: "1" } });
    if (r.status !== 0 || !existsSync(file)) die("o vsce não conseguiu empacotar (veja a saída acima)");
  } else if (!p.endsWith(".vsix")) die("o arquivo precisa terminar em .vsix");
  const nomes = nomesDoZip(readFileSync(file));
  const seg = nomes.filter((n) => SEGREDO.test(n));
  if (seg.length) die(`o pacote leva arquivo que pode ter segredo: ${seg.slice(0, 3).join(", ")}. Acrescente ao .vscodeignore.`);
  const lixo = nomes.filter((n) => /(^|\/)(\._|\.DS_Store$)/.test(n));
  if (lixo.length) die(`o pacote leva ${lixo.length} arquivos de lixo do macOS (${lixo[0]}). Acrescente **/._* e **/.DS_Store ao .vscodeignore.`);
  return { file, dir };
}

async function enviarCodigo(dir, id, versao) {
  const fs = arquivos(dir);
  const r = await api("POST", `/api/v1/extensoes/${encodeURIComponent(id)}/codigo?v=${encodeURIComponent(versao)}`, { body: zipar(fs), headers: { "content-type": "application/zip" } });
  console.log(`${green("✓")} código-fonte guardado ${dim(`(${r.arquivos} arquivos da pasta original)`)}`);
}

/** "2026-12-25 10:00" no horário deste computador */
function quando(s) {
  const m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)$/);
  if (!m) die('use --em "AAAA-MM-DD HH:MM"');
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (+d < Date.now()) die("o horário de --em já passou");
  return d.toISOString();
}

async function salvar(p, nomePadrao, saida) {
  const conf = loadConf();
  if (!conf.token) die(`sem token. Rode ${bold("encaixe login")}.`);
  let r; try { r = await fetch(conf.url + p, { headers: { authorization: `Bearer ${conf.token}` } }); } catch (e) { die(`não consegui falar com ${conf.url}: ${e.cause?.code || e.message}`); }
  if (!r.ok) { const t = await r.text(); let m = t.slice(0, 200); try { m = JSON.parse(t).erro; } catch { /* texto */ } die(`${m} ${dim(`(HTTP ${r.status})`)}`); }
  const name = saida || path.basename((r.headers.get("content-disposition") || "").match(/filename="([^"]+)"/)?.[1] || nomePadrao);
  const b = Buffer.from(await r.arrayBuffer());
  writeFileSync(name, b);
  console.log(`${green("✓")} ${name} ${dim(`(${kb(b.length)})`)}`);
  return r;
}

async function upload(file) {
  const buf = readFileSync(file);
  console.log(`${dim("enviando")} ${path.basename(file)} ${dim(`(${kb(buf.length)})`)}`);
  const r = await api("POST", "/api/v1/enviar", { body: buf, headers: { "content-type": "application/octet-stream", "x-file-name": encodeURIComponent(path.basename(file)) } });
  console.log(`${green("✓")} ${bold(r.extensao)} ${r.versao} ${r.nova ? dim("(extensão nova na loja)") : r.repetida ? dim("(essa versão já estava na loja)") : ""}`);
  return r;
}

async function waitJob(id) {
  let seen = 0;
  for (let i = 0; i < 200; i++) {
    const j = await api("GET", `/api/v1/trabalhos/${id}`);
    const lines = (j.log || "").split("\n");
    for (const l of lines.slice(seen)) if (l.trim()) console.log(dim("  │ ") + l);
    seen = Math.max(seen, lines.length - 1);
    if (j.status === "publicada") { console.log(`${green("✓")} publicada no Marketplace: ${coral(`https://marketplace.visualstudio.com/items?itemName=${j.extensao}`)}`); return j; }
    if (j.status === "cancelada") die("a publicação foi cancelada.");
    if (j.status === "falhou") die("a publicação falhou (log acima). Corrija e rode de novo.");
    await new Promise((r) => setTimeout(r, 2500));
  }
  console.log(yellow("ainda rodando. Acompanhe com: ") + `encaixe trabalhos ${id}`);
}

const HELP = `
${bold("encaixe")} ${dim(VERSION)}  envia e publica extensões do VS Code pela loja Encaixe

${bold("Conta")}
  login [--url URL]            guarda o token da CLI (crie em Painel > CLI e tokens)
  logout                       apaga o token guardado
  eu                           mostra quem está conectado
  diagnostico                  confere Node, token, permissões e acesso à loja
  atualizar                    troca esta CLI pela versão da loja

${bold("Extensões")}
  lista [--json]               todas as extensões, com instalações e versão
  info <publisher.nome> [--json]
  baixar <publisher.nome> [--versao X] [--saida arquivo]
                               baixa o .vsix
  codigo <publisher.nome> [--versao X] [--pacote] [--saida arquivo]
                               baixa o código-fonte completo em .zip

${bold("Publicar")}
  conferir [pasta]             mostra o que falta antes de publicar (não envia nada)
  versao <patch|minor|major|1.2.3> [pasta]
                               sobe o número no package.json
  enviar <arquivo.vsix|pasta>  sobe o .vsix (de uma pasta, guarda também o código-fonte)
  fonte <pasta>                guarda só o código-fonte de uma versão que já está na loja
  publicar <publisher.nome> [--versao X] [--em "AAAA-MM-DD HH:MM"] [--sem-esperar]
                               publica no Visual Studio Marketplace, agora ou agendado
  deploy [arquivo.vsix|pasta] [--testar] [--em ...] [--sem-codigo]
                               enviar + publicar + acompanhar (padrão: pasta atual)
                               com --testar, empacota e confere sem enviar
  trabalhos [id]               últimas publicações, ou o log de uma
  cancelar <id>                tira da fila uma publicação que não começou

${bold("Variáveis")}
  ENCAIXE_TOKEN, ENCAIXE_URL   substituem o que foi guardado pelo login (bom para CI)

${bold("Exemplo")}
  encaixe versao patch && encaixe deploy
`;

/** Compara a pasta com a loja. Devolve a lista de problemas que impedem publicar. */
async function conferir(dir) {
  const pkg = lerPkg(dir), id = `${pkg.publisher}.${pkg.name}`, graves = [], avisos = [];
  for (const k of ["name", "version", "publisher"]) if (!pkg[k]) graves.push(`falta "${k}" no package.json`);
  if (!pkg.engines?.vscode) graves.push('falta "engines.vscode" no package.json');
  if (pkg.icon && !existsSync(path.join(dir, pkg.icon))) graves.push(`o ícone ${pkg.icon} não existe`);
  if (/\.svg$/i.test(pkg.icon || "")) graves.push("o ícone precisa ser PNG, não SVG");
  if (pkg.main && !["", ".js", ".cjs", "/index.js"].some((x) => existsSync(path.join(dir, pkg.main + x))) && !pkg.scripts?.["vscode:prepublish"]) graves.push(`o arquivo main (${pkg.main}) não existe`);
  if (!pkg.icon) avisos.push("sem ícone");
  if (!existsSync(path.join(dir, "README.md"))) avisos.push("sem README.md");
  if (!existsSync(path.join(dir, "CHANGELOG.md"))) avisos.push("sem CHANGELOG.md");
  if ((pkg.description || "").length < 40) avisos.push("descrição curta demais para a busca");
  if (!pkg.categories?.length || pkg.categories[0] === "Other") avisos.push('categoria "Other" não aparece nos filtros do Marketplace');
  if (!pkg.repository) avisos.push('falta "repository"');
  const e = (await api("GET", "/api/v1/extensoes")).extensoes.find((x) => x.id.toLowerCase() === id.toLowerCase());
  if (e?.versao_marketplace) {
    const n = (v) => v.split(/[.-]/).slice(0, 3).map(Number), [a, b] = [n(String(pkg.version)), n(e.versao_marketplace)];
    const d = a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    if (d <= 0) graves.push(`a versão ${pkg.version} não é maior que a publicada (${e.versao_marketplace}). Rode: encaixe versao patch`);
  }
  console.log(`${bold(id)} ${pkg.version} ${dim(e ? `na loja: ${e.versao ?? "-"}, no Marketplace: ${e.versao_marketplace ?? "-"}` : "ainda não está na loja")}`);
  for (const g of graves) console.log(`  ${red("✗")} ${g}`);
  for (const w of avisos) console.log(`  ${yellow("!")} ${w}`);
  if (!graves.length) console.log(`  ${green("✓")} pode publicar`);
  return graves;
}

const cmds = {
  async login(a) {
    const conf = loadConf();
    const url = (a.flags.url || conf.url || DEFAULT_URL).replace(/\/$/, "");
    const token = a.flags.token || process.env.ENCAIXE_TOKEN || (await askHidden(`Token da CLI (${url}/painel/tokens): `));
    if (!/^enc_[A-Za-z0-9_-]{20,80}$/.test(token)) die("token com formato inválido (começa com enc_)");
    process.env.ENCAIXE_TOKEN = token; process.env.ENCAIXE_URL = url; // confere antes de guardar
    const me = await api("GET", "/api/v1/eu");
    saveConf({ url, token });
    console.log(`${green("✓")} conectado como ${bold(me.nome)} ${dim(`(token "${me.token}", ${me.permissoes.join(", ")})`)}`);
    console.log(dim(`token guardado em ${CONF}`));
  },
  async logout() { if (existsSync(CONF)) saveConf({ url: loadConf().url }); console.log("token apagado deste computador. Para invalidar de vez, revogue no painel."); },
  async eu() { const me = await api("GET", "/api/v1/eu"); console.log(`${bold(me.nome)} <${me.email}>\ntoken: ${me.token}\npermissões: ${me.permissoes.join(", ")}\nloja: ${loadConf().url}`); },
  async lista(a) {
    const r = await api("GET", "/api/v1/extensoes");
    if (a.flags.json) return console.log(JSON.stringify(r.extensoes, null, 2));
    console.log(dim(`${pad("EXTENSÃO", 52)} ${pad("LOJA", 10)} ${pad("MARKETPLACE", 12)} ${pad("INSTALAÇÕES", 12)} STATUS`));
    for (const e of r.extensoes) console.log(`${pad(e.id, 52)} ${pad(e.versao ?? "-", 10)} ${pad(e.versao_marketplace ?? "-", 12)} ${pad((e.instalacoes ?? 0).toLocaleString("pt-BR"), 12)} ${e.status}`);
    console.log(dim(`\n${r.extensoes.length} extensões`));
  },
  async info(a) {
    const id = a._[1] || die("informe publisher.nome");
    const e = await api("GET", `/api/v1/extensoes/${encodeURIComponent(id)}`);
    if (a.flags.json) return console.log(JSON.stringify(e, null, 2));
    console.log(`${bold(e.nome)} ${dim(e.id)}\n${e.descricao || ""}\n`);
    console.log(`status: ${e.status}   na loja: ${e.versao ?? "-"}   no Marketplace: ${e.versao_marketplace ?? "-"}`);
    console.log(`instalações: ${(e.instalacoes ?? 0).toLocaleString("pt-BR")}   nota: ${e.nota ?? "sem nota"}   página: ${coral(e.pagina)}`);
    if (e.versoes?.length) { console.log(dim("\nversões")); for (const v of e.versoes) console.log(`  ${pad(v.versao, 12)} ${pad(kb(v.tamanho), 9)} ${v.publicada ? green("publicada") : dim("só na loja")}  ${dim(v.enviada.slice(0, 10))} ${dim(v.origem)}`); }
  },
  async baixar(a) {
    const id = a._[1] || die("informe publisher.nome");
    await salvar(`/i/${encodeURIComponent(id)}/baixar${a.flags.versao ? `?v=${encodeURIComponent(a.flags.versao)}` : ""}`, `${id}.vsix`, a.flags.saida);
  },
  async codigo(a) {
    const id = a._[1] || die("informe publisher.nome");
    const s = new URLSearchParams(); if (a.flags.versao) s.set("v", a.flags.versao); if (a.flags.pacote) s.set("o", "pacote");
    const r = await salvar(`/api/v1/extensoes/${encodeURIComponent(id)}/codigo?${s}`, `${id}-codigo.zip`, a.flags.saida);
    console.log(dim(r.headers.get("x-origem") === "pasta" ? "pasta original do projeto" : "conteúdo completo do pacote publicado"));
  },
  async conferir(a) { if ((await conferir(path.resolve(a._[1] || "."))).length) process.exitCode = 1; },
  async versao(a) {
    const alvo = a._[1] || die("informe patch, minor, major ou um número como 1.2.3"), dir = path.resolve(a._[2] || "."), f = path.join(dir, "package.json"), pkg = lerPkg(dir);
    const [x, y, z] = String(pkg.version).split(".").map((n) => parseInt(n, 10) || 0);
    const v = { patch: `${x}.${y}.${z + 1}`, minor: `${x}.${y + 1}.0`, major: `${x + 1}.0.0` }[alvo] || alvo;
    if (!/^\d+\.\d+\.\d+$/.test(v)) die("versão inválida: use patch, minor, major ou 1.2.3");
    // troca só o número, para não reformatar o arquivo
    const txt = readFileSync(f, "utf8"), re = /("version"\s*:\s*")[^"]*(")/, novo = txt.replace(re, (_, i, j) => i + v + j);
    if (!re.test(txt) || JSON.parse(novo).version !== v) die("não consegui trocar a versão no package.json");
    writeFileSync(f, novo);
    console.log(`${green("✓")} ${pkg.name}: ${pkg.version} para ${bold(v)}`);
  },
  async enviar(a) {
    const { file, dir } = findVsix(a._[1]), r = await upload(file);
    if (dir && !a.flags["sem-codigo"]) await enviarCodigo(dir, r.extensao, r.versao);
  },
  async fonte(a) { const dir = path.resolve(a._[1] || "."), p = lerPkg(dir); await enviarCodigo(dir, `${p.publisher}.${p.name}`, a.flags.versao || p.version); },
  async publicar(a) {
    const id = a._[1] || die("informe publisher.nome"), em = a.flags.em ? quando(a.flags.em) : null;
    const r = await api("POST", `/api/v1/extensoes/${encodeURIComponent(id)}/publicar`, { body: JSON.stringify({ versao: a.flags.versao || null, em }), headers: { "content-type": "application/json" } });
    if (em) return console.log(`${green("✓")} ${r.extensao} ${r.versao} agendada para ${new Date(em).toLocaleString("pt-BR")} ${dim(`(trabalho ${r.trabalho}; encaixe cancelar ${r.trabalho} desfaz)`)}`);
    console.log(`${green("✓")} ${r.extensao} ${r.versao} na fila de publicação ${dim(`(trabalho ${r.trabalho})`)}`);
    if (!a.flags["sem-esperar"]) await waitJob(r.trabalho);
  },
  async deploy(a) {
    const alvo = path.resolve(a._[1] || ".");
    if (a.flags.em) quando(a.flags.em); // erro de data aparece antes de enviar
    if (existsSync(alvo) && statSync(alvo).isDirectory() && (await conferir(alvo)).length) die("corrija os itens marcados e rode de novo.");
    const { file, dir } = findVsix(alvo);
    if (a.flags.testar) return console.log(`${green("✓")} teste: pacote pronto em ${file}. Nada foi enviado.`);
    const up = await upload(file);
    if (dir && !a.flags["sem-codigo"]) await enviarCodigo(dir, up.extensao, up.versao);
    await cmds.publicar({ _: ["publicar", up.extensao], flags: { ...a.flags, versao: up.versao } });
  },
  async cancelar(a) { const id = a._[1] || die("informe o número do trabalho"); await api("POST", `/api/v1/trabalhos/${encodeURIComponent(id)}/cancelar`); console.log(`${green("✓")} trabalho ${id} cancelado`); },
  async diagnostico() {
    const l = (ok, t) => console.log(`${ok ? green("✓") : red("✗")} ${t}`), conf = loadConf();
    l(+process.versions.node.split(".")[0] >= 18, `Node ${process.versions.node}`);
    l(true, `CLI ${VERSION} em ${realpathSync(fileURLToPath(import.meta.url))}`);
    l(!!conf.token, conf.token ? "token guardado" : "sem token: rode encaixe login");
    if (!conf.token) { process.exitCode = 1; return; }
    const me = await api("GET", "/api/v1/eu"); l(true, `loja ${conf.url} responde; conectado como ${me.nome}`);
    for (const p of ["ler", "enviar", "publicar"]) l(me.permissoes.includes(p), `permissão ${p}`);
    const v = spawnSync("npx", ["--version"], { encoding: "utf8", shell: process.platform === "win32" }); l(v.status === 0, "npx disponível para empacotar pastas");
  },
  async atualizar() {
    const eu = realpathSync(fileURLToPath(import.meta.url)), novo = `${eu}.novo`;
    try { await salvar("/cli/encaixe.mjs", "encaixe.mjs", novo); } catch (e) { die(e.message); }
    if (!readFileSync(novo, "utf8").startsWith("#!/usr/bin/env node")) { rmSync(novo); die("a loja devolveu um arquivo inesperado; nada mudou"); }
    chmodSync(novo, 0o755); renameSync(novo, eu);
    console.log(`${green("✓")} atualizada: ${readFileSync(eu, "utf8").match(/VERSION = "([^"]+)"/)?.[1]}`);
  },
  async trabalhos(a) {
    if (a._[1]) {
      const j = await api("GET", `/api/v1/trabalhos/${encodeURIComponent(a._[1])}`);
      console.log(`${bold(j.extensao)} ${j.versao}  ${STATUS[j.status] || j.status}  ${dim(j.criado)}\n${j.log}`);
      return;
    }
    const r = await api("GET", "/api/v1/trabalhos");
    for (const j of r.trabalhos) console.log(`${pad("#" + j.id, 6)} ${pad(j.extensao, 48)} ${pad(j.versao, 10)} ${pad(j.via, 7)} ${STATUS[j.status] || j.status}  ${dim(j.criado.slice(0, 16).replace("T", " "))}`);
  },
};
const ALIAS = { list: "lista", ls: "lista", upload: "enviar", publish: "publicar", whoami: "eu", jobs: "trabalhos", download: "baixar", source: "codigo", check: "conferir", version: "versao", doctor: "diagnostico", update: "atualizar", cancel: "cancelar" };

const a = args(process.argv.slice(2));
const cmd = ALIAS[a._[0]] || a._[0];
if (a.flags.version) console.log(VERSION);
else if (!cmd || a.flags.help || cmd === "ajuda" || cmd === "help") console.log(HELP);
else if (!Object.hasOwn(cmds, cmd)) die(`comando desconhecido: ${a._[0]}. Rode encaixe --help`);
else await cmds[cmd](a);
