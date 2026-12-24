import "server-only";
import { q, one } from "./db";

export const CATEGORIAS: Record<string, string> = {
  "AI": "IA",
  "Chat": "Chat",
  "Data Science": "Ciência de dados",
  "Debuggers": "Depuradores",
  "Education": "Educação",
  "Extension Packs": "Pacotes de extensões",
  "Formatters": "Formatadores",
  "Keymaps": "Atalhos",
  "Language Packs": "Pacotes de idioma",
  "Linters": "Linters",
  "Machine Learning": "Aprendizado de máquina",
  "Notebooks": "Notebooks",
  "Programming Languages": "Linguagens",
  "SCM Providers": "Controle de versão",
  "Snippets": "Snippets",
  "Testing": "Testes",
  "Themes": "Temas",
  "Visualization": "Visualização",
  "Other": "Outros",
};
export const catLabel = (c: string) => CATEGORIAS[c] ?? c;

/** Guarda a resposta por 60 s e renova por trás: a loja abre na hora mesmo com a VPS ocupada. */
const guardado = new Map<string, { em: number; valor: Promise<unknown>; renovando: boolean }>();
function cache<T>(chave: string, ler: () => Promise<T>): Promise<T> {
  const c = guardado.get(chave);
  const agora = Date.now();
  if (c) {
    if (agora - c.em > 60_000 && !c.renovando) {
      c.renovando = true;
      ler().then((v) => guardado.set(chave, { em: Date.now(), valor: Promise.resolve(v), renovando: false })).catch(() => { c.renovando = false; });
    }
    return c.valor as Promise<T>;
  }
  if (guardado.size > 200) guardado.clear();
  const valor = ler();
  guardado.set(chave, { em: agora, valor, renovando: false });
  valor.catch(() => guardado.delete(chave));
  return valor;
}
/** Chame depois de mudar uma extensão: a loja mostra a mudança no próximo acesso. */
export function esquecerCatalogo() { guardado.clear(); }

export type Ext = {
  id: number; publisher: string; name: string; display_name: string; short_description: string | null;
  categories: string[]; tags: string[]; latest_version: string | null; has_icon: boolean; status: string;
  featured: boolean; visible: boolean; repository: string | null; homepage: string | null; license: string | null; engine: string | null;
  mk_id: string | null; mk_version: string | null; mk_installs: string | null; mk_downloads: string | null; mk_rating: string | null; mk_rating_count: number | null;
  mk_trending: string | null; mk_published_at: string | null; mk_updated_at: string | null; mk_synced_at: string | null;
  created_at: string; updated_at: string; versions_count?: number; has_file?: boolean;
};

const COLS = `e.id, e.publisher, e.name, e.display_name, e.short_description, e.categories, e.tags, e.latest_version, e.has_icon, e.status,
  e.featured, e.visible, e.repository, e.homepage, e.license, e.engine, e.mk_id, e.mk_version, e.mk_installs, e.mk_downloads, e.mk_rating,
  e.mk_rating_count, e.mk_trending, e.mk_published_at, e.mk_updated_at, e.mk_synced_at, e.created_at, e.updated_at,
  (select count(*)::int from versions v where v.extension_id=e.id) versions_count,
  exists(select 1 from versions v where v.extension_id=e.id) has_file`;

const PUBLIC = "e.visible and e.status <> 'arquivada'";

export type Ordem = "instalacoes" | "recentes" | "nome" | "nota" | "tendencia" | "atualizadas";
const ORDER: Record<Ordem, string> = {
  instalacoes: "coalesce(e.mk_installs,0) desc",
  recentes: "coalesce(e.mk_published_at, e.created_at) desc",
  nome: "lower(e.display_name)",
  nota: "coalesce(e.mk_rating,0) desc, coalesce(e.mk_rating_count,0) desc",
  tendencia: "coalesce(e.mk_trending,0) desc",
  atualizadas: "coalesce(e.mk_updated_at, e.updated_at) desc",
};

export async function listPublic(opts: { busca?: string; categoria?: string; ordem?: Ordem; limite?: number; destaque?: boolean } = {}) {
  const p: unknown[] = [];
  const w = [PUBLIC];
  if (opts.busca) {
    p.push(`%${opts.busca.toLowerCase()}%`);
    w.push(`(lower(e.display_name) like $${p.length} or lower(e.name) like $${p.length} or lower(coalesce(e.short_description,'')) like $${p.length} or exists (select 1 from unnest(e.tags) t where lower(t) like $${p.length}))`);
  }
  if (opts.categoria) { p.push(opts.categoria); w.push(`$${p.length} = any(e.categories)`); }
  if (opts.destaque) w.push("e.featured");
  p.push(Math.min(opts.limite ?? 200, 500));
  const ler = () => q<Ext>(`select ${COLS} from extensions e where ${w.join(" and ")} order by ${ORDER[opts.ordem ?? "instalacoes"]}, e.id limit $${p.length}`, p);
  return opts.busca ? ler() : cache(`lista:${JSON.stringify(opts)}`, ler);
}

export async function getPublic(publisher: string, name: string) {
  return one<Ext & { readme: string | null; changelog: string | null; contributes: Record<string, number> }>(
    `select ${COLS}, e.readme, e.changelog, e.contributes from extensions e where lower(e.publisher)=lower($1) and e.name=$2 and ${PUBLIC}`, [publisher, name]);
}

export async function versionsOf(extensionId: number) {
  return q<{ id: number; version: string; size_bytes: string; sha256: string; engine: string | null; source: string; created_at: string; published_at: string | null }>(
    "select id, version, size_bytes, sha256, engine, source, created_at, published_at from versions where extension_id=$1 order by created_at desc", [extensionId]);
}

export async function categoryCounts() {
  return cache("categorias", () => q<{ category: string; n: number }>(
    `select c category, count(*)::int n from extensions e, unnest(e.categories) c where ${PUBLIC} group by c order by n desc, c`));
}

export async function totals() {
  return one<{ n: number; installs: string; publicadas: number }>(
    `select count(*)::int n, coalesce(sum(mk_installs),0) installs, count(*) filter (where status='publicada')::int publicadas from extensions e where ${PUBLIC}`);
}

export function parseId(id: string): [string, string] | null {
  const m = decodeURIComponent(id).match(/^([A-Za-z0-9][A-Za-z0-9-]*)\.([A-Za-z0-9][A-Za-z0-9-]*)$/);
  return m ? [m[1], m[2]] : null;
}
