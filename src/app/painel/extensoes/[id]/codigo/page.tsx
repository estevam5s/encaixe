import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, File, Folder, Search, FileDiff, GitBranch } from "lucide-react";
import { strFromU8 } from "fflate";
import { q, one } from "@/lib/db";
import { parseId } from "@/lib/catalog";
import { bytes } from "@/lib/format";
import { listar, ler, buscarNoCodigo, comparar, versoesComPasta, ehTexto, type Arq, type Origem } from "@/lib/fonte";
import { PageTitle, Pane, Badge, Empty } from "@/components/painel/ui";
import { Codigo } from "@/components/painel/codigo";

export const metadata = { title: "Código-fonte" };
type SP = { v?: string; o?: string; f?: string; q?: string; com?: string };
type No = { dirs: Map<string, No>; files: Arq[]; n: number; size: number };

function arvore(fs: Arq[]): No {
  const r: No = { dirs: new Map(), files: [], n: 0, size: 0 };
  for (const f of fs) {
    let no = r; r.n++; r.size += f.size;
    for (const p of f.path.split("/").slice(0, -1)) { if (!no.dirs.has(p)) no.dirs.set(p, { dirs: new Map(), files: [], n: 0, size: 0 }); no = no.dirs.get(p)!; no.n++; no.size += f.size; }
    no.files.push(f);
  }
  return r;
}
function Ramo({ no, atual, link, base = "" }: { no: No; atual: string; link: (f: string) => string; base?: string }) {
  return (
    <ul className={base ? "ml-[9px] border-l border-border pl-2" : ""}>
      {[...no.dirs].map(([n, d]) => (
        <li key={n}><details open={d.n < 12 || atual.startsWith(`${base}${n}/`)}><summary className="flex cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-1 text-[13px] hover:bg-muted"><Folder size={14} className="shrink-0 text-muted-foreground" /><span className="truncate font-medium">{n}</span><span className="cb-faint ml-auto text-[11.5px]">{d.n}</span></summary><Ramo no={d} atual={atual} link={link} base={`${base}${n}/`} /></details></li>
      ))}
      {no.files.map((f) => <li key={f.path}><Link href={link(f.path)} scroll={false} aria-current={atual === f.path ? "page" : undefined} className={`flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[13px] hover:bg-muted ${atual === f.path ? "bg-muted font-medium" : ""}`}><File size={14} className="shrink-0 text-muted-foreground" /><span className="truncate" title={f.path}>{f.path.split("/").pop()}</span><span className="cb-faint ml-auto shrink-0 text-[11.5px]">{bytes(f.size)}</span></Link></li>)}
    </ul>
  );
}
const IMG: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" };

export default async function CodigoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const p = parseId((await params).id); if (!p) notFound();
  const e = await one<{ id: number; publisher: string; name: string; display_name: string; latest_version: string | null; repository: string | null }>("select id, publisher, name, display_name, latest_version, repository from extensions where lower(publisher)=lower($1) and name=$2", p);
  if (!e) notFound();
  const id = `${e.publisher}.${e.name}`, sp = await searchParams;
  const vs = (await q<{ version: string }>("select version from versions where extension_id=$1 order by created_at desc", [e.id])).map((v) => v.version);
  const comPasta = await versoesComPasta(id);
  const v = vs.includes(sp.v ?? "") ? sp.v! : vs.includes(e.latest_version ?? "") ? e.latest_version! : vs[0];
  const voltar = <div className="mb-2 text-[13px] text-muted-foreground"><Link href="/painel/extensoes" className="hover:underline">Extensões</Link> / <Link href={`/painel/extensoes/${id}`} className="hover:underline">{e.display_name}</Link></div>;
  if (!v) return <>{voltar}<PageTitle title="Código-fonte" /><Empty title="Nenhum pacote guardado">Envie o .vsix desta extensão para ver e baixar o código.</Empty></>;
  const o: Origem = sp.o === "pacote" || !comPasta.includes(v) ? "pacote" : "pasta";
  const fs = (await listar(id, v, o).catch(() => null)) ?? [];
  const link = (m: Partial<SP>) => { const u = new URLSearchParams(); for (const [k, x] of Object.entries({ v, o, ...m })) if (x) u.set(k, x); return `/painel/extensoes/${id}/codigo?${u}`; };
  const termo = (sp.q ?? "").trim().slice(0, 80);
  const achados = termo.length >= 2 ? await buscarNoCodigo(id, v, o, termo) : null;
  const dif = sp.com && vs.includes(sp.com) && sp.com !== v ? await comparar(id, sp.com, v) : null;
  const atual = sp.f && fs.some((f) => f.path === sp.f) ? sp.f : fs.find((f) => /^readme(\.md)?$/i.test(f.path))?.path ?? fs.find((f) => f.path === "package.json")?.path ?? fs[0]?.path ?? "";
  const dados = atual ? await ler(id, v, o, atual) : null;
  const tam = fs.find((f) => f.path === atual)?.size ?? 0, ext = atual.split(".").pop()?.toLowerCase() ?? "";
  const texto = dados && ehTexto(atual, dados) && dados.length < 800_000 ? strFromU8(dados) : null;
  const no = arvore(fs);
  return (
    <>
      {voltar}
      <PageTitle title={`Código de ${e.display_name}`} sub={<>{no.n} arquivos em {fs.reduce((s, f) => s.add(f.path.split("/").slice(0, -1).join("/")), new Set<string>()).size} pastas, {bytes(no.size)}. {o === "pasta" ? "Pasta original do projeto, enviada pela CLI." : "Conteúdo completo do pacote publicado."}</>}>
        {e.repository && <a href={e.repository} target="_blank" rel="noopener" className="cb-btn"><GitBranch size={15} /> Repositório</a>}
        <a href={`/painel/api/codigo/${id}?v=${v}&o=${o}`} className="cb-btn cb-btn-ink"><Download size={15} /> Baixar tudo (.zip)</a>
      </PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form action={`/painel/extensoes/${id}/codigo`} className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="c-v">Versão</label><select id="c-v" name="v" defaultValue={v} className="cb-input !w-auto">{vs.map((x) => <option key={x}>{x}</option>)}</select>
          <label className="sr-only" htmlFor="c-o">Origem</label><select id="c-o" name="o" defaultValue={o} className="cb-input !w-auto">{comPasta.includes(v) && <option value="pasta">Pasta original</option>}<option value="pacote">Pacote .vsix</option></select>
          <span className="relative"><Search size={15} className="cb-faint absolute left-3 top-1/2 -translate-y-1/2" /><label className="sr-only" htmlFor="c-q">Buscar no código</label><input id="c-q" name="q" defaultValue={termo} placeholder="Buscar dentro dos arquivos" className="cb-input !w-[250px] !pl-9" /></span>
          {vs.length > 1 && <><label className="sr-only" htmlFor="c-c">Comparar com</label><select id="c-c" name="com" defaultValue={sp.com ?? ""} className="cb-input !w-auto"><option value="">Comparar com...</option>{vs.filter((x) => x !== v).map((x) => <option key={x}>{x}</option>)}</select></>}
          <button className="cb-btn">Aplicar</button>
        </form>
      </div>
      {!comPasta.includes(v) && <p className="mb-4 max-w-[900px] text-[13px] text-muted-foreground">Este é o código como foi empacotado. Se a extensão era compilada (TypeScript, webpack), os arquivos originais ficam na pasta do projeto: mande com <code>encaixe fonte ./pasta</code> e eles aparecem aqui.</p>}
      {dif && <Pane className="mb-4" title={`O que mudou de ${sp.com} para ${v}`} action={<Link href={link({})} className="cb-btn cb-btn-sm">Fechar</Link>}>
        {dif.length ? <ul>{dif.map((d) => <li key={d.path} className="flex items-center gap-3 border-t border-border py-2 text-[13px] first:border-0"><FileDiff size={14} className="text-muted-foreground" /><Badge k={d.tipo === "novo" ? "ok" : d.tipo === "apagado" ? "erro" : "aviso"}>{d.tipo}</Badge><code className="min-w-0 flex-1 truncate">{d.path}</code><span className="cb-num cb-faint text-[12px]">{bytes(d.antes)} para {bytes(d.depois)}</span></li>)}</ul> : <p className="text-[13.5px] text-muted-foreground">Os dois pacotes têm os mesmos arquivos, com o mesmo conteúdo.</p>}
      </Pane>}
      {achados && <Pane className="mb-4" title={`${achados.length}${achados.length === 200 ? " ou mais" : ""} resultados para “${termo}”`} action={<Link href={link({})} className="cb-btn cb-btn-sm">Fechar</Link>}>
        <ul className="cb-scroll max-h-[340px] overflow-y-auto">{achados.map((a, i) => <li key={i}><Link href={link({ f: a.path }) + `#L${a.line}`} className="block border-t border-border py-1.5 text-[13px] hover:bg-muted"><span className="text-muted-foreground">{a.path}:{a.line}</span> <code className="cb-code block truncate">{a.text}</code></Link></li>)}</ul>
      </Pane>}
      <div className="grid grid-cols-12 gap-4">
        <Pane className="col-span-12 lg:col-span-4 xl:col-span-3" title="Arquivos"><div className="cb-scroll -mx-2 max-h-[72vh] overflow-y-auto px-2"><Ramo no={no} atual={atual} link={(f) => link({ f })} /></div></Pane>
        <section className="cb-pane col-span-12 overflow-hidden lg:col-span-8 xl:col-span-9" aria-label="Arquivo aberto">
          {texto !== null ? <Codigo key={`${v}${o}${atual}`} id={id} base={v} path={atual} texto={texto} tamanho={bytes(tam)} editavel={o === "pacote" && !atual.startsWith(".vsix/")} baixar={`/painel/api/codigo/${id}?v=${v}&o=${o}&f=${encodeURIComponent(atual)}`} />
            : <div><header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 text-[13px]"><code className="truncate">{atual}</code><a className="cb-btn cb-btn-sm" href={`/painel/api/codigo/${id}?v=${v}&o=${o}&f=${encodeURIComponent(atual)}`}><Download size={13} /> Arquivo</a></header>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <div className="grid min-h-[300px] place-items-center p-8">{dados && IMG[ext] ? <img alt={atual} className="max-h-[60vh] max-w-full" src={`data:${IMG[ext]};base64,${Buffer.from(dados).toString("base64")}`} /> : <Empty title="Arquivo binário ou grande demais para mostrar">{bytes(tam)}. Baixe para abrir no computador.</Empty>}</div></div>}
        </section>
      </div>
    </>
  );
}
