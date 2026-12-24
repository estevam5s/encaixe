import "server-only";
import { strFromU8 } from "fflate";
import { q } from "./db";
import { tudo, ehTexto } from "./fonte";

export type Item = { ok: boolean; peso: number; nome: string; dica: string };
export type Alerta = { nivel: "erro" | "aviso"; texto: string; arquivo?: string };
export type Relatorio = { id: string; nome: string; nota: number; itens: Item[]; alertas: Alerta[]; arquivos: number; bytes: number; versao: string | null };

const SEGREDOS: [RegExp, string][] = [
  [/gh[pousr]_[A-Za-z0-9]{36}/, "token do GitHub"], [/github_pat_[A-Za-z0-9_]{50,}/, "token do GitHub"], [/\bsk_live_[A-Za-z0-9]{20,}/, "chave secreta da Stripe"],
  [/\bAKIA[0-9A-Z]{16}\b/, "chave da AWS"], [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "chave privada"], [/\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{32,}/, "chave de API de IA"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, "chave do Google"], [/\bxox[baprs]-[A-Za-z0-9-]{20,}/, "token do Slack"], [/\benc_[A-Za-z0-9_-]{30,}/, "token da Encaixe"],
];
const cache = new Map<string, { alertas: Alerta[]; arquivos: number; bytes: number }>();

/** Varre o pacote atrás de segredo esquecido e de arquivo que não deveria ir para quem instala. */
async function varrer(id: string, v: string, sha: string) {
  const c = cache.get(sha); if (c) return c;
  const f = (await tudo(id, v, "pacote").catch(() => null)) ?? {};
  const alertas: Alerta[] = []; let bytes = 0; const nomes = Object.keys(f);
  for (const [p, d] of Object.entries(f)) {
    bytes += d.length;
    if (/(^|\/)\.env(\.|$)/.test(p) && !/example/.test(p)) alertas.push({ nivel: "erro", texto: "Arquivo .env dentro do pacote", arquivo: p });
    if (ehTexto(p, d) && d.length < 1_500_000) { const t = strFromU8(d); for (const [re, n] of SEGREDOS) if (re.test(t)) alertas.push({ nivel: "erro", texto: `Parece ter ${n}`, arquivo: p }); }
    if (d.length > 1_000_000) alertas.push({ nivel: "aviso", texto: `Arquivo de ${(d.length / 1048576).toFixed(1).replace(".", ",")} MB deixa o pacote pesado`, arquivo: p });
  }
  const lixo = nomes.filter((p) => /(^|\/)(\._|\.DS_Store$|__MACOSX\/)/.test(p));
  if (lixo.length) alertas.push({ nivel: "aviso", texto: `${lixo.length} arquivos de lixo do macOS (._ ou .DS_Store)`, arquivo: lixo[0] });
  if (nomes.some((p) => /\.map$/.test(p))) alertas.push({ nivel: "aviso", texto: "Source maps (.map) vão junto no pacote", arquivo: nomes.find((p) => /\.map$/.test(p)) });
  try {
    const pkg = JSON.parse(strFromU8(f["package.json"]));
    if (pkg.activationEvents?.includes("*")) alertas.push({ nivel: "aviso", texto: "Liga em toda abertura do VS Code (activationEvents \"*\")", arquivo: "package.json" });
    if (pkg.enableProposedApi) alertas.push({ nivel: "aviso", texto: "Usa API proposta, que o Marketplace recusa", arquivo: "package.json" });
  } catch { /* extensão sem pacote guardado */ }
  const r = { alertas, arquivos: nomes.length, bytes };
  if (cache.size > 200) cache.clear();
  cache.set(sha, r);
  return r;
}

type E = { id: number; publisher: string; name: string; display_name: string; short_description: string | null; has_icon: boolean; readme: string | null; changelog: string | null; license: string | null; repository: string | null; categories: string[]; tags: string[]; engine: string | null; latest_version: string | null; mk_version: string | null; mk_updated_at: string | null; sha256: string | null; v: string | null };
export async function relatorios(extensionId?: number): Promise<Relatorio[]> {
  const es = await q<E>(`select e.*, v.sha256, v.version v from extensions e left join lateral (select sha256, version from versions where extension_id=e.id order by (version=e.latest_version) desc, created_at desc limit 1) v on true
    where e.status <> 'arquivada' and ($1::int is null or e.id=$1) order by e.display_name`, [extensionId ?? null]);
  const out: Relatorio[] = [];
  for (const e of es) {
    const id = `${e.publisher}.${e.name}`, rd = e.readme ?? "";
    const dias = e.mk_updated_at ? (Date.now() - +new Date(e.mk_updated_at)) / 864e5 : null;
    const itens: Item[] = [
      { nome: "Ícone próprio", ok: e.has_icon, peso: 14, dica: "Ponha icon no package.json: PNG quadrado de 128 px ou mais." },
      { nome: "README completo", ok: rd.length > 1200, peso: 14, dica: "Explique o que faz, como instalar e como usar, com pelo menos 1.200 caracteres." },
      { nome: "Imagem ou GIF no README", ok: /!\[|<img/i.test(rd), peso: 10, dica: "Uma captura da extensão funcionando ajuda quem está decidindo instalar." },
      { nome: "Descrição curta", ok: (e.short_description ?? "").length >= 40, peso: 10, dica: "A description aparece na busca: use de 40 a 150 caracteres." },
      { nome: "Categoria certa", ok: e.categories.length > 0 && e.categories[0] !== "Other", peso: 10, dica: "Só em Other ela não aparece nos filtros do Marketplace. Escolha uma categoria." },
      { nome: "Palavras de busca", ok: e.tags.length >= 4, peso: 8, dica: "Preencha keywords com 4 ou mais termos que alguém digitaria." },
      { nome: "Histórico de mudanças", ok: (e.changelog ?? "").length > 80, peso: 8, dica: "Crie um CHANGELOG.md; ele vira uma aba na página da extensão." },
      { nome: "Licença", ok: !!e.license, peso: 6, dica: "Declare license no package.json." },
      { nome: "Repositório", ok: !!e.repository, peso: 6, dica: "Declare repository para as pessoas poderem abrir issues." },
      { nome: "Atualizada no último ano", ok: dias != null && dias < 365, peso: 8, dica: dias == null ? "Ainda não publicada." : `A última atualização foi há ${Math.round(dias / 30)} meses.` },
      { nome: "Loja igual ao Marketplace", ok: !!e.v && (!e.mk_version || e.mk_version === e.latest_version), peso: 6, dica: "A versão guardada aqui é diferente da publicada." },
    ];
    const s = e.sha256 && e.v ? await varrer(id, e.v, e.sha256) : { alertas: [] as Alerta[], arquivos: 0, bytes: 0 };
    const base = itens.reduce((a, i) => a + (i.ok ? i.peso : 0), 0);
    out.push({ id, nome: e.display_name, itens, ...s, versao: e.v, nota: Math.max(0, base - s.alertas.filter((a) => a.nivel === "erro").length * 25) });
  }
  return out;
}
