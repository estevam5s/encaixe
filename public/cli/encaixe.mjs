#!/usr/bin/env node
// encaixe: CLI da loja Encaixe (https://lojaextensoes.sysresearch.com.br)
// Envia, publica e acompanha extensões do VS Code pelo terminal. Precisa de Node 18 ou mais novo. Sem dependências.
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline";

const VERSION = "1.0.0";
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

function args(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=");
      if (v !== undefined) out.flags[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith("-")) out.flags[k] = argv[++i];
      else out.flags[k] = true;
    } else if (a === "-h") out.flags.help = true;
    else if (a === "-v") out.flags.version = true;
    else out._.push(a);
  }
  return out;
}

function ask(q, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      const w = rl._writeToOutput?.bind(rl);
      rl._writeToOutput = (s) => { if (s.includes(q)) w?.(s); else w?.(""); };
    }
    rl.question(q, (a) => { rl.close(); if (hidden) process.stdout.write("\n"); resolve(a.trim()); });
  });
}

const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const pad = (s, n) => String(s ?? "").padEnd(n).slice(0, n);
const STATUS = { na_fila: yellow("na fila"), publicando: yellow("publicando"), publicada: green("publicada"), falhou: red("falhou") };

function findVsix(target) {
  const p = path.resolve(target || ".");
  if (!existsSync(p)) die(`não achei ${p}`);
  if (statSync(p).isFile()) { if (!p.endsWith(".vsix")) die("o arquivo precisa terminar em .vsix"); return p; }
  if (!existsSync(path.join(p, "package.json"))) die(`${p} não tem package.json nem é um .vsix`);
  console.log(dim(`empacotando ${p} com vsce...`));
  const pkg = JSON.parse(readFileSync(path.join(p, "package.json"), "utf8"));
  const out = path.join(p, `${pkg.name}-${pkg.version}.vsix`);
  const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["-y", "@vscode/vsce", "package", "-o", out], { cwd: p, stdio: "inherit", env: { ...process.env, COPYFILE_DISABLE: "1" } });
  if (r.status !== 0 || !existsSync(out)) die("o vsce não conseguiu empacotar (veja a saída acima)");
  return out;
}

async function upload(file) {
  const buf = readFileSync(file);
  console.log(`${dim("enviando")} ${path.basename(file)} ${dim(`(${kb(buf.length)})`)}`);
  const r = await api("POST", "/api/v1/enviar", { body: buf, headers: { "content-type": "application/octet-stream", "x-file-name": encodeURIComponent(path.basename(file)) } });
  console.log(`${green("✓")} ${bold(r.extensao)} ${r.versao} ${r.nova ? dim("(extensão nova na loja)") : r.repetida ? dim("(essa versão já estava na loja)") : ""}`);
  return r;
}

async function waitJob(id) {
  let seen = 0, last = "";
  for (let i = 0; i < 200; i++) {
    const j = await api("GET", `/api/v1/trabalhos/${id}`);
    const lines = (j.log || "").split("\n");
    for (const l of lines.slice(seen)) if (l.trim()) console.log(dim("  │ ") + l);
    seen = Math.max(seen, lines.length - 1);
    if (j.status !== last) last = j.status;
    if (j.status === "publicada") { console.log(`${green("✓")} publicada no Marketplace: ${coral(`https://marketplace.visualstudio.com/items?itemName=${j.extensao}`)}`); return j; }
    if (j.status === "falhou") die("a publicação falhou (log acima). Corrija e rode de novo.");
    await new Promise((r) => setTimeout(r, 2500));
  }
  console.log(yellow("ainda rodando. Acompanhe com: ") + `encaixe trabalhos ${id}`);
}

const HELP = `
${bold("encaixe")} ${dim(VERSION)}  envia e publica extensões do VS Code pela loja Encaixe

${bold("Uso")}
  encaixe <comando> [opções]

${bold("Conta")}
  login [--url URL]            guarda o token da CLI (crie em Painel > CLI e tokens)
  logout                       apaga o token guardado
  eu                           mostra quem está conectado

${bold("Extensões")}
  lista [--json]               todas as extensões da loja, com instalações e versão
  info <publisher.nome>        detalhes, versões e status no Marketplace
  baixar <publisher.nome> [--versao X]   baixa o .vsix

${bold("Publicar")}
  enviar <arquivo.vsix|pasta>  sobe o .vsix para a loja (uma pasta é empacotada com vsce)
  publicar <publisher.nome> [--versao X] [--sem-esperar]
                               publica no Visual Studio Marketplace pela fila da loja
  deploy [arquivo.vsix|pasta]  enviar + publicar + acompanhar até o fim (padrão: pasta atual)
  trabalhos [id]               últimas publicações, ou o log de uma

${bold("Variáveis")}
  ENCAIXE_TOKEN, ENCAIXE_URL   substituem o que foi guardado pelo login (bom para CI)

${bold("Exemplos")}
  encaixe login
  encaixe deploy ./minha-extensao
  encaixe enviar minha-extensao-1.2.0.vsix && encaixe publicar EstevamSouza.minha-extensao
`;

const cmds = {
  async login(a) {
    const conf = loadConf();
    const url = (a.flags.url || conf.url || DEFAULT_URL).replace(/\/$/, "");
    const token = a.flags.token || (await ask(`Token da CLI (${url}/painel/tokens): `, true));
    if (!/^enc_[A-Za-z0-9_-]{20,80}$/.test(token)) die("token com formato inválido (começa com enc_)");
    saveConf({ url, token });
    const me = await api("GET", "/api/v1/eu");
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
    console.log(`${bold(e.nome)} ${dim(e.id)}\n${e.descricao || ""}\n`);
    console.log(`status: ${e.status}   na loja: ${e.versao ?? "-"}   no Marketplace: ${e.versao_marketplace ?? "-"}`);
    console.log(`instalações: ${(e.instalacoes ?? 0).toLocaleString("pt-BR")}   nota: ${e.nota ?? "sem nota"}   página: ${coral(e.pagina)}`);
    if (e.versoes?.length) { console.log(dim("\nversões")); for (const v of e.versoes) console.log(`  ${pad(v.versao, 12)} ${pad(kb(v.tamanho), 9)} ${v.publicada ? green("publicada") : dim("só na loja")}  ${dim(v.enviada.slice(0, 10))} ${dim(v.origem)}`); }
  },
  async baixar(a) {
    const id = a._[1] || die("informe publisher.nome");
    const conf = loadConf();
    const r = await fetch(`${conf.url}/i/${id}/baixar${a.flags.versao ? `?v=${a.flags.versao}` : ""}`);
    if (!r.ok) die(`HTTP ${r.status}`);
    const name = (r.headers.get("content-disposition") || "").match(/filename="([^"]+)"/)?.[1] || `${id}.vsix`;
    writeFileSync(name, Buffer.from(await r.arrayBuffer()));
    console.log(`${green("✓")} ${name}`);
  },
  async enviar(a) { await upload(findVsix(a._[1])); },
  async publicar(a) {
    const id = a._[1] || die("informe publisher.nome");
    const r = await api("POST", `/api/v1/extensoes/${encodeURIComponent(id)}/publicar`, { body: JSON.stringify({ versao: a.flags.versao || null }), headers: { "content-type": "application/json" } });
    console.log(`${green("✓")} ${r.extensao} ${r.versao} na fila de publicação ${dim(`(trabalho ${r.trabalho})`)}`);
    if (!a.flags["sem-esperar"]) await waitJob(r.trabalho);
  },
  async deploy(a) {
    const file = findVsix(a._[1]);
    const up = await upload(file);
    await cmds.publicar({ _: ["publicar", up.extensao], flags: { versao: up.versao } });
  },
  async trabalhos(a) {
    if (a._[1]) {
      const j = await api("GET", `/api/v1/trabalhos/${a._[1]}`);
      console.log(`${bold(j.extensao)} ${j.versao}  ${STATUS[j.status] || j.status}  ${dim(j.criado)}\n${j.log}`);
      return;
    }
    const r = await api("GET", "/api/v1/trabalhos");
    for (const j of r.trabalhos) console.log(`${pad("#" + j.id, 6)} ${pad(j.extensao, 48)} ${pad(j.versao, 10)} ${pad(j.via, 7)} ${STATUS[j.status] || j.status}  ${dim(j.criado.slice(0, 16).replace("T", " "))}`);
  },
};
const ALIAS = { list: "lista", ls: "lista", upload: "enviar", publish: "publicar", whoami: "eu", jobs: "trabalhos", download: "baixar" };

const a = args(process.argv.slice(2));
const cmd = ALIAS[a._[0]] || a._[0];
if (a.flags.version) console.log(VERSION);
else if (!cmd || a.flags.help || cmd === "ajuda" || cmd === "help") console.log(HELP);
else if (!cmds[cmd]) die(`comando desconhecido: ${a._[0]}. Rode encaixe --help`);
else await cmds[cmd](a);
