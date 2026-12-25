import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header, Footer } from "@/components/loja/chrome";
import { ExtIcon, Stars, Baixar } from "@/components/loja/card";
import { CopyLine } from "@/components/loja/copy";
import { getPublic, versionsOf, parseId, catLabel } from "@/lib/catalog";
import { avaliacoes } from "@/lib/avaliacoes";
import { renderMarkdown } from "@/lib/markdown";
import { num, date, dateTime, bytes, ago } from "@/lib/format";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = parseId((await params).id), e = p ? await getPublic(p[0], p[1]) : null;
  return e ? { title: e.display_name, description: e.short_description ?? undefined, alternates: { canonical: `/itens/${e.publisher}.${e.name}` }, openGraph: { type: "website", siteName: "Encaixe", locale: "pt_BR", url: `/itens/${e.publisher}.${e.name}`, images: [`/i/${e.publisher}.${e.name}/icone`] }, twitter: { card: "summary" } } : { title: "Extensão não encontrada" };
}
const H = ({ children }: { children: React.ReactNode }) => <h2 className="mb-[6px] text-[16px] font-semibold text-[#424242]">{children}</h2>;
const chip = "rounded-[2px] border border-[#D6D6D6] px-[6px] py-[3px] text-[13px] hover:border-black";
const az = "text-[14px] text-[#0065B3] underline";

export default async function Item({ params, searchParams }: Props) {
  const p = parseId((await params).id), e = p && await getPublic(p[0], p[1]);
  if (!e) notFound();
  const id = `${e.publisher}.${e.name}`, pub = !!e.mk_id, sp = await searchParams;
  const abas = [{ k: "visao", l: "Visão geral" }, { k: "versoes", l: "Histórico de versões" }, ...(e.changelog ? [{ k: "mudancas", l: "Mudanças" }] : []), ...(pub ? [{ k: "perguntas", l: "Perguntas" }, { k: "avaliacoes", l: "Avaliações" }] : [])];
  const aba = abas.find((a) => a.k === sp.aba)?.k ?? "visao";
  const [versions, avs] = await Promise.all([versionsOf(e.id), aba === "avaliacoes" ? avaliacoes(e.publisher, e.name) : []]);
  const arq = versions.find((v) => v.version === e.latest_version) ?? versions[0], base = `/i/${id}/arquivo`, mk = `https://marketplace.visualstudio.com/items?itemName=${id}`;
  const gh = e.repository?.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)/)?.[1], cat = e.categories[0];
  const info: [string, React.ReactNode][] = [["Versão", e.mk_version ?? e.latest_version ?? "?"], ...(e.mk_published_at ? [["Lançada em", dateTime(e.mk_published_at)] as [string, string]] : []), ...(e.mk_updated_at ? [["Atualizada em", dateTime(e.mk_updated_at)] as [string, string]] : []), ["Publisher", "Estevam Souza"], ["Identificador", id], ...(e.engine ? [["VS Code", e.engine] as [string, string]] : []), ...(arq ? [["Tamanho", bytes(arq.size_bytes)] as [string, string]] : [])];
  return (
    <>
      <Header trilha={[{ l: "Visual Studio Code", href: "/" }, ...(cat ? [{ l: catLabel(cat), href: `/busca?categoria=${encodeURIComponent(cat)}` }] : []), { l: e.display_name }]} />
      <main>
        <section className="bg-[#EFF1F3]"><div className="mx-auto flex min-h-[243px] max-w-[1192px] gap-[38px] px-4 pb-[33px] pt-[37px] max-sm:flex-col max-sm:gap-4">
          <ExtIcon e={e} size={124} className="ml-[14px] shrink-0 max-sm:ml-0" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-semibold leading-[30px]">{e.display_name}</h1>
            <div className="mt-[7px] flex flex-wrap items-center gap-x-[11px] gap-y-1 text-[14px]">
              <a href="https://marketplace.visualstudio.com/publishers/EstevamSouza" target="_blank" rel="noopener" className="text-[18px] font-semibold underline">Estevam Souza</a>
              {pub && <><span aria-hidden="true">|</span><span className="flex items-center gap-1"><Baixar className="size-[15px]" />{num(e.mk_installs)} instalações</span><span aria-hidden="true">|</span><Link href={`/itens/${id}?aba=avaliacoes`} className="flex items-center gap-1.5"><Stars r={e.mk_rating} size={18} /> <span className="text-[16px]">({e.mk_rating_count ?? 0})</span></Link></>}<span aria-hidden="true">|</span><span>Grátis</span>
            </div>
            {e.short_description && <p className="mt-[18px] max-w-[640px] text-[14px] leading-[21px]">{e.short_description}</p>}
            <div className="mt-[17px] flex flex-wrap items-center gap-x-[14px] gap-y-3 text-[14px]">
              {pub ? <a href={`vscode:extension/${id}`} className="grid h-[32px] min-w-[120px] place-items-center bg-[#107C10] px-4 font-semibold text-white hover:bg-[#0B6A0B]">Instalar</a> : arq && <a href={`/i/${id}/baixar?v=${arq.version}`} className="grid h-[32px] place-items-center bg-[#107C10] px-5 font-semibold text-white hover:bg-[#0B6A0B]">Baixar .vsix</a>}
              <a href="https://code.visualstudio.com/docs/configure/extensions/extension-marketplace" target="_blank" rel="noopener" className="underline">Problemas para instalar?</a>
              {!pub && <span className="text-[#6B4A00]">Ainda não está no Marketplace oficial: instale pelo arquivo .vsix.</span>}
            </div>
          </div>
        </div></section>
        <div className="mx-auto max-w-[1192px] px-4">
          <nav className="lj-noscroll flex overflow-x-auto border-b border-[#C8C8C8] sm:ml-5" aria-label="Abas da extensão">{abas.map((a) => <Link key={a.k} href={`/itens/${id}${a.k === "visao" ? "" : `?aba=${a.k}`}`} scroll={false} aria-current={aba === a.k ? "page" : undefined} className={`-mb-px whitespace-nowrap border-b-2 px-4 pb-[9px] pt-[11px] text-[16px] ${aba === a.k ? "border-[#0F6CBD] text-[#0F6CBD]" : "border-transparent text-[#424242] hover:text-black"}`}>{a.l}</Link>)}</nav>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-10 pb-16 pt-[30px] sm:px-[33px] lg:grid-cols-[minmax(0,711px)_300px]">
            <div className="min-w-0">
              {aba === "visao" && (e.readme ? <article className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(e.readme, base) }} /> : <p>Esta extensão não tem README.</p>)}
              {aba === "mudancas" && <article className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(e.changelog!, base) }} />}
              {aba === "versoes" && (versions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-[14px]"><thead><tr className="border-b border-[#C8C8C8]"><th className="py-2 font-semibold">Versão</th><th className="font-semibold">Atualizada</th><th className="font-semibold">VS Code</th><th className="font-semibold">Tamanho</th><th /></tr></thead><tbody>{versions.map((v) => <tr key={v.id} className="border-b border-[#E8E8E8]"><td className="py-2.5">{v.version}</td><td>{date(v.published_at ?? v.created_at)}</td><td>{v.engine}</td><td>{bytes(v.size_bytes)}</td><td className="text-right"><a className={az} href={`/i/${id}/baixar?v=${v.version}`}>Baixar</a></td></tr>)}</tbody></table></div> : <p className="text-[14px]">O histórico desta extensão está só no <a className={az} href={mk} target="_blank" rel="noopener">Marketplace</a>.</p>)}
              {aba === "perguntas" && <div className="text-[14px]"><p>As perguntas são feitas e respondidas na página oficial, com a sua conta da Microsoft{gh && " ou do GitHub"}.</p><p className="mt-3 flex gap-5"><a className={az} href={`${mk}&ssr=false#qna`} target="_blank" rel="noopener">Perguntar no Marketplace</a>{gh && <a className={az} href={`https://github.com/${gh}/issues`} target="_blank" rel="noopener">Abrir uma issue no GitHub</a>}</p></div>}
              {aba === "avaliacoes" && <div>
                <div className="flex flex-wrap items-center gap-4 border-b border-[#E8E8E8] pb-5"><span className="text-[40px] font-light leading-none">{e.mk_rating ? Number(e.mk_rating).toFixed(1).replace(".", ",") : "0"}</span><span><Stars r={e.mk_rating} size={20} /><span className="block text-[13px] text-[#6B6B6B]">{e.mk_rating_count ?? 0} avaliações</span></span><a href={`${mk}&ssr=false#review-details`} target="_blank" rel="noopener" className="ml-auto border border-[#0F6CBD] px-4 py-1.5 text-[14px] text-[#0F6CBD]">Avaliar no Marketplace</a></div>
                {avs.length ? <ul>{avs.map((a) => <li key={a.id} className="border-b border-[#E8E8E8] py-5 text-[14px]"><p className="flex flex-wrap items-center gap-3"><b className="font-semibold">{a.nome}</b><Stars r={a.nota} /><span className="text-[13px] text-[#6B6B6B]">{date(a.quando)}, versão {a.versao}</span></p>{a.texto && <p className="mt-2 whitespace-pre-line">{a.texto}</p>}{a.resposta && <p className="mt-3 border-l-2 border-[#C8C8C8] pl-3"><b className="font-semibold">Estevam Souza:</b> {a.resposta}</p>}</li>)}</ul> : <p className="py-6 text-[14px]">Ninguém avaliou ainda.</p>}
              </div>}
            </div>
            <aside className="space-y-[21px] text-[13px] text-[#424242]" aria-label="Detalhes">
              {pub && <div><H>Instalar pelo teclado</H><p className="mb-2">Abra o Quick Open (Ctrl+P ou Cmd+P), cole e tecle Enter:</p><CopyLine text={`ext install ${id}`} /></div>}
              {e.categories.length > 0 && <div><H>Categorias</H><div className="flex flex-wrap gap-[6px]">{e.categories.map((c) => <Link key={c} href={`/busca?categoria=${encodeURIComponent(c)}`} className={chip}>{catLabel(c)}</Link>)}</div></div>}
              {e.tags.length > 0 && <div><H>Tags</H><div className="flex flex-wrap gap-[6px]">{e.tags.slice(0, 20).map((t) => <Link key={t} href={`/busca?q=${encodeURIComponent(t)}`} className={chip}>{t}</Link>)}</div></div>}
              <div><H>Funciona com</H><p>Universal</p></div>
              <div><H>Recursos</H><ul className="space-y-[2px]">{e.repository && <li><a href={e.repository} target="_blank" rel="noopener nofollow" className={az}>Repositório</a></li>}{e.homepage && <li><a href={e.homepage} target="_blank" rel="noopener nofollow" className={az}>Página do projeto</a></li>}{e.license && <li className="text-[14px]">Licença {e.license}</li>}{e.changelog && <li><Link href={`/itens/${id}?aba=mudancas`} className={az}>Mudanças</Link></li>}{arq && <li><a href={`/i/${id}/baixar?v=${arq.version}`} className={az}>Baixar a extensão (.vsix)</a></li>}</ul></div>
              {gh && <div><H>Detalhes do projeto</H><a href={`https://github.com/${gh}`} target="_blank" rel="noopener" className={`${az} flex items-center gap-[7px]`}><svg viewBox="0 0 16 16" className="size-[14px] fill-black" aria-hidden="true"><path d="M8 0a8 8 0 00-2.53 15.59c.4.07.55-.17.55-.38v-1.34c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.34.66.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.01.08-2.11 0 0 .67-.21 2.2.82a7.6 7.6 0 014 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.91.08 2.11.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.19c0 .21.15.46.55.38A8 8 0 008 0z" /></svg>{gh}</a></div>}
              <div><H>Mais informações</H><dl className="grid grid-cols-[100px_1fr] gap-x-2 gap-y-[7px] text-[12px]">{info.map(([k, v]) => <div key={k} className="contents"><dt>{k}</dt><dd className="break-words">{v}</dd></div>)}{pub && <><dt>Página oficial</dt><dd><a href={mk} target="_blank" rel="noopener" className="text-[#0065B3] underline">Ver no Marketplace</a></dd></>}</dl>{e.mk_synced_at && <p className="mt-3 text-[12px] text-[#6B6B6B]">Números lidos do Marketplace {ago(e.mk_synced_at)}.</p>}</div>
            </aside>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
