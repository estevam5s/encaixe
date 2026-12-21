import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, ExternalLink, BadgeCheck, GitBranch, Globe, Scale } from "lucide-react";
import { Header, Footer } from "@/components/loja/chrome";
import { ExtIcon, Stars } from "@/components/loja/card";
import { CopyLine } from "@/components/loja/copy";
import { getPublic, versionsOf, parseId, catLabel } from "@/lib/catalog";
import { renderMarkdown } from "@/lib/markdown";
import { num, date, bytes, ago } from "@/lib/format";

export const dynamic = "force-dynamic";

const RECURSOS: Record<string, string> = {
  commands: "Comandos", configuration: "Configurações", snippets: "Snippets", themes: "Temas de cor", iconThemes: "Temas de ícones",
  languages: "Linguagens", grammars: "Gramáticas", keybindings: "Atalhos", views: "Visões", viewsContainers: "Painéis",
  menus: "Menus", debuggers: "Depuradores", extensionPack: "Extensões no pacote", productIconThemes: "Ícones do produto", jsonValidation: "Validação JSON",
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = parseId((await params).id);
  const e = p ? await getPublic(p[0], p[1]) : null;
  if (!e) return { title: "Extensão não encontrada" };
  return { title: e.display_name, description: e.short_description ?? undefined, openGraph: { images: [`/i/${e.publisher}.${e.name}/icone`] } };
}

export default async function Item({ params, searchParams }: Props) {
  const p = parseId((await params).id);
  if (!p) notFound();
  const e = await getPublic(p[0], p[1]);
  if (!e) notFound();
  const { aba = "visao" } = await searchParams;
  const id = `${e.publisher}.${e.name}`;
  const versions = await versionsOf(e.id);
  const latestFile = versions.find((v) => v.version === e.latest_version) ?? versions[0];
  const base = `/i/${id}/arquivo`;
  const abas = [
    { k: "visao", l: "Visão geral" },
    { k: "mudancas", l: "Mudanças", hide: !e.changelog },
    { k: "versoes", l: "Versões" },
    { k: "recursos", l: "O que ela traz" },
  ].filter((a) => !a.hide);
  const published = !!e.mk_id;
  return (
    <>
      <Header atual="busca" />
      <main>
        <section className="border-b border-[#E5E5E5] bg-[#F8F8F8]">
          <div className="mx-auto flex max-w-[1160px] gap-7 px-4 py-9 max-sm:flex-col max-sm:gap-4">
            <ExtIcon e={e} size={128} className="shrink-0 max-sm:!size-20" />
            <div className="min-w-0 flex-1">
              <h1 className="text-[clamp(26px,3.4vw,36px)] font-semibold leading-tight">{e.display_name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[15px] text-[#444]">
                <span className="flex items-center gap-1">Estevam Souza <BadgeCheck className="size-4 fill-[#1F5F8B] text-white" aria-label="Publisher verificado" /></span>
                <span className="text-[#CCC]" aria-hidden="true">|</span>
                {e.mk_installs != null && <><span className="flex items-center gap-1"><Download className="size-4" strokeWidth={1.6} /> {num(e.mk_installs)} instalações</span><span className="text-[#CCC]" aria-hidden="true">|</span></>}
                <span className="flex items-center gap-2"><Stars r={e.mk_rating} /> <span className="text-[#6B6B6B]">({e.mk_rating_count ?? 0})</span></span>
                <span className="text-[#CCC]" aria-hidden="true">|</span>
                <span className="font-bold text-[#2F7D32]">Grátis</span>
              </div>
              {e.short_description && <p className="mt-3 max-w-[760px] text-[16px] leading-relaxed text-[#222]">{e.short_description}</p>}
              <div className="mt-5 flex flex-wrap gap-2.5">
                {published && <a href={`vscode:extension/${id}`} className="inline-flex h-10 items-center bg-[#FF5A36] px-6 text-[15px] font-semibold text-white hover:bg-[#D93A17]">Instalar no VS Code</a>}
                {published && <a href={`https://marketplace.visualstudio.com/items?itemName=${id}`} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 border border-[#BDBDBD] bg-white px-4 text-[15px] hover:border-black">Ver no Marketplace <ExternalLink className="size-4" /></a>}
                {latestFile && <a href={`/i/${id}/baixar?v=${latestFile.version}`} className="inline-flex h-10 items-center gap-2 border border-[#BDBDBD] bg-white px-4 text-[15px] hover:border-black"><Download className="size-4" /> Baixar .vsix ({bytes(latestFile.size_bytes)})</a>}
              </div>
              {!published && <p className="mt-3 text-[14px] text-[#8A5A00]">Ainda não publicada no Marketplace oficial. Por enquanto, instale pelo arquivo .vsix.</p>}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1160px] px-4">
          <nav className="lj-noscroll flex overflow-x-auto border-b border-[#E5E5E5]" aria-label="Abas da extensão">
            {abas.map((a) => (
              <Link key={a.k} href={`/itens/${id}${a.k === "visao" ? "" : `?aba=${a.k}`}`} scroll={false} aria-current={aba === a.k ? "page" : undefined}
                className={`whitespace-nowrap border-b-[3px] px-4 py-3 text-[16px] ${aba === a.k ? "border-[#FF5A36] font-semibold" : "border-transparent text-[#444] hover:text-black"}`}>{a.l}</Link>
            ))}
          </nav>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-w-0">
              {aba === "visao" && (e.readme
                ? <article className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(e.readme, base) }} />
                : <p className="text-[#6B6B6B]">Esta extensão ainda não tem README guardado na loja. {published && <a className="text-[#0B54C4] underline" href={`https://marketplace.visualstudio.com/items?itemName=${id}`}>Veja a página no Marketplace.</a>}</p>)}
              {aba === "mudancas" && e.changelog && <article className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(e.changelog, base) }} />}
              {aba === "versoes" && (
                versions.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-[14px]">
                      <thead><tr className="border-b border-[#DDD] text-[#6B6B6B]"><th className="py-2 font-semibold">Versão</th><th className="font-semibold">Enviada</th><th className="font-semibold">No Marketplace</th><th className="font-semibold">VS Code</th><th className="font-semibold">Tamanho</th><th /></tr></thead>
                      <tbody>
                        {versions.map((v) => (
                          <tr key={v.id} className="border-b border-[#EEE]">
                            <td className="py-2.5 font-mono">{v.version}</td>
                            <td>{date(v.created_at)}</td>
                            <td>{v.published_at ? date(v.published_at) : <span className="text-[#8A8A8A]">não publicada</span>}</td>
                            <td className="font-mono text-[13px]">{v.engine}</td>
                            <td>{bytes(v.size_bytes)}</td>
                            <td className="text-right"><a className="text-[#0B54C4] underline" href={`/i/${id}/baixar?v=${v.version}`}>Baixar</a></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="text-[#6B6B6B]">Nenhum .vsix guardado na loja ainda.</p>
              )}
              {aba === "recursos" && (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {Object.entries(e.contributes || {}).filter(([, n]) => n > 0).map(([k, n]) => (
                    <li key={k} className="flex items-center justify-between border border-[#E5E5E5] px-4 py-3"><span>{RECURSOS[k] ?? k}</span><b className="text-[18px]">{n}</b></li>
                  ))}
                  {!Object.keys(e.contributes || {}).length && <li className="text-[#6B6B6B]">Sem dados do pacote.</li>}
                </ul>
              )}
            </div>

            <aside className="space-y-7 text-[14px]" aria-label="Detalhes">
              {published && (
                <div>
                  <h2 className="mb-2 text-[15px] font-semibold">Instalação rápida</h2>
                  <p className="mb-2 text-[#555]">No VS Code, abra o Quick Open (Ctrl+P ou Cmd+P), cole e tecle Enter:</p>
                  <CopyLine text={`ext install ${id}`} />
                  <p className="mb-2 mt-3 text-[#555]">Ou no terminal:</p>
                  <CopyLine text={`code --install-extension ${id}`} />
                </div>
              )}
              {e.categories.length > 0 && (
                <div>
                  <h2 className="mb-2 text-[15px] font-semibold">Categorias</h2>
                  <div className="flex flex-wrap gap-1.5">{e.categories.map((c) => <Link key={c} href={`/busca?categoria=${encodeURIComponent(c)}`} className="bg-[#EDEDED] px-2.5 py-1 hover:bg-[#DDD]">{catLabel(c)}</Link>)}</div>
                </div>
              )}
              {e.tags.length > 0 && (
                <div>
                  <h2 className="mb-2 text-[15px] font-semibold">Tags</h2>
                  <div className="flex flex-wrap gap-1.5">{e.tags.slice(0, 20).map((t) => <Link key={t} href={`/busca?q=${encodeURIComponent(t)}`} className="border border-[#DDD] px-2 py-0.5 text-[13px] hover:border-black">{t}</Link>)}</div>
                </div>
              )}
              {(e.repository || e.homepage || e.license) && (
                <div>
                  <h2 className="mb-2 text-[15px] font-semibold">Links</h2>
                  <ul className="space-y-1.5 text-[#0B54C4]">
                    {e.repository && <li><a href={e.repository} target="_blank" rel="noopener nofollow" className="flex items-center gap-2 hover:underline"><GitBranch className="size-4" /> Repositório</a></li>}
                    {e.homepage && <li><a href={e.homepage} target="_blank" rel="noopener nofollow" className="flex items-center gap-2 hover:underline"><Globe className="size-4" /> Site</a></li>}
                    {e.license && <li className="flex items-center gap-2 text-[#444]"><Scale className="size-4" /> Licença {e.license}</li>}
                  </ul>
                </div>
              )}
              <div>
                <h2 className="mb-2 text-[15px] font-semibold">Mais informações</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                  <dt className="text-[#6B6B6B]">Versão</dt><dd className="font-mono">{e.mk_version ?? e.latest_version ?? "?"}</dd>
                  {e.mk_published_at && <><dt className="text-[#6B6B6B]">Publicada</dt><dd>{date(e.mk_published_at)}</dd></>}
                  {e.mk_updated_at && <><dt className="text-[#6B6B6B]">Atualizada</dt><dd>{ago(e.mk_updated_at)}</dd></>}
                  <dt className="text-[#6B6B6B]">Identificador</dt><dd className="break-all font-mono text-[13px]">{id.toLowerCase()}</dd>
                  {e.engine && <><dt className="text-[#6B6B6B]">VS Code</dt><dd className="font-mono text-[13px]">{e.engine}</dd></>}
                </dl>
              </div>
            </aside>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
