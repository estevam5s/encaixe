import Link from "next/link";
import Script from "next/script";
import ChatSistema from "@/components/chat-sistema";
import { Logo } from "@/components/brand";
import { currentAdmin } from "@/lib/auth";
import { LEGAL_LINKS } from "@/lib/legal-links";
import { categoryCounts, catLabel, listPublic, totals } from "@/lib/catalog";
import { ExtIcon } from "@/components/loja/card";
import { InstalarRodape } from "@/components/loja/instalar-rodape";

const Lupa = () => <svg viewBox="0 0 20 20" className="size-[20px]" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><circle cx="12" cy="8" r="6" /><path d="M7.7 12.3L1.5 18.5" strokeLinecap="square" /></svg>;
export { Lupa };

/** Barra preta. Publicar, CLI e Painel só existem na página para quem entrou. */
export async function Header({ atual, trilha }: { atual?: string; trilha?: { l: string; href?: string }[] }) {
  const a = await currentAdmin();
  const tabs = [{ href: "/", l: "Visual Studio Code", k: "inicio" }, ...(a ? [{ href: "/publicar", l: "Publicar", k: "publicar" }, { href: "/cli", l: "CLI", k: "cli" }] : [])];
  return (
    <header>
      <div className="bg-black text-white">
        <div className="mx-auto flex h-[34px] max-w-[1192px] items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-[11px]" aria-label="Encaixe, início"><Logo className="h-[17px] w-auto" ink="#FFFFFF" /><span className="h-[15px] w-px bg-white" aria-hidden="true" /><span className="text-[16px]">Extensões</span></Link>
          <nav className="flex items-center gap-6 text-[12px]" aria-label="Conta">
            {a ? <a href="/painel" className="flex h-[34px] items-center hover:underline">{a.name}</a> : <a href="/login" className="flex h-[34px] items-center hover:underline">Entrar</a>}
            {trilha ? <form action="/busca" role="search" className="hidden items-center gap-1.5 sm:flex"><label htmlFor="hq" className="sr-only">Buscar extensões</label><input id="hq" name="q" className="h-[21px] w-[152px] border border-[#8A8A8A] bg-[#5E5E5E] px-1.5 text-[13px] text-white outline-none focus:bg-white focus:text-black" /><button aria-label="Buscar"><Lupa /></button></form>
              : <Link href="/busca" prefetch aria-label="Buscar extensões" className="grid h-[34px] w-[34px] place-items-center"><Lupa /></Link>}
          </nav>
        </div>
      </div>
      {trilha ? (
        <div className="bg-[#232323] text-white">
          <div className="mx-auto flex min-h-[45px] max-w-[1192px] flex-wrap items-center justify-between gap-x-6 px-4 text-[13px] font-semibold">
            <nav aria-label="Trilha" className="flex min-w-0 flex-wrap gap-x-1.5 px-2.5 py-2">{trilha.map((t, i) => <span key={i} className="flex gap-1.5">{i > 0 && <span aria-hidden="true">&gt;</span>}{t.href ? <Link href={t.href} className="hover:underline">{t.l}</Link> : <span aria-current="page">{t.l}</span>}</span>)}</nav>
            <p className="px-2.5 max-md:hidden">Ainda não tem o Visual Studio Code? <a href="https://code.visualstudio.com/download" target="_blank" rel="noopener" className="font-normal text-[#3794FF] underline">Baixe agora.</a></p>
          </div>
        </div>
      ) : (
        <div className="border-b border-[#E3E3E3] bg-[#FAFAFA]">
          <div className="mx-auto flex max-w-[1192px] items-center justify-between px-4">
            <nav className="lj-noscroll flex overflow-x-auto border-l border-[#E8E8E8]" aria-label="Seções">{tabs.map((t) => <Link key={t.k} href={t.href} prefetch className="lj-tab" aria-current={atual === t.k || (atual === "busca" && t.k === "inicio") ? "page" : undefined}>{t.l}</Link>)}</nav>
            {a && <div className="hidden gap-[34px] text-[14px] font-semibold text-[#005A9E] underline lg:flex"><Link href="/cli" prefetch className="flex h-[45px] items-center hover:text-black">Usar pela CLI</Link><a href="/painel/enviar" className="flex h-[45px] items-center hover:text-black">Publicar extensões</a></div>}
          </div>
        </div>
      )}
    </header>
  );
}

const externo = (h: string) => (h.startsWith("http") ? { target: "_blank", rel: "noopener" } : {});

export async function Footer() {
  const [a, t, populares, cats] = await Promise.all([currentAdmin(), totals(), listPublic({ ordem: "instalacoes", limite: 18 }), categoryCounts()]);
  const n = (v: unknown) => Number(v ?? 0).toLocaleString("pt-BR");
  const numeros: [string, string][] = [[n(t?.n), "extensões na loja"], [n(t?.installs), "instalações no Marketplace"], [n(cats.length), "categorias"]];
  const cols: [string, [string, string][]][] = [
    ["Extensões", [["Todas", "/busca"], ["Mais instaladas", "/busca?ordem=instalacoes"], ["Adicionadas recentemente", "/busca?ordem=recentes"], ["Em alta", "/busca?ordem=tendencia"]]],
    ["Categorias", cats.slice(0, 7).map((c) => [`${catLabel(c.category)} (${c.n})`, `/busca?categoria=${encodeURIComponent(c.category)}`])],
    ["Ajuda", [["Como instalar uma extensão", "https://code.visualstudio.com/docs/configure/extensions/extension-marketplace"], ["Instalar de um .vsix", "https://code.visualstudio.com/docs/configure/extensions/extension-marketplace#_install-from-a-vsix"], ["Baixar o VS Code", "https://code.visualstudio.com/download"], ["Situação dos sistemas", "https://sistemas.estevamsouza.com.br/sla"]]],
    ["O autor", [["Página no Marketplace", "https://marketplace.visualstudio.com/publishers/EstevamSouza"], ["Código no GitHub", "https://github.com/estevam5s"], ["Site pessoal", "https://www.estevamsouza.com.br"], ...((a ? [["Painel", "/painel"], ["Como publicar", "/publicar"], ["Guia da CLI", "/cli"]] : [["Entrar", "/login"]]) as [string, string][])]],
    ["Documentos", LEGAL_LINKS.map(([h, l]) => [l, h])],
  ];
  return (
    <footer className="bg-[#1B1B1B] text-white">
      <div className="border-b border-[#333]">
        <div className="mx-auto grid max-w-[1192px] gap-x-[70px] gap-y-9 px-4 py-[52px] lg:grid-cols-[1fr_minmax(0,520px)]">
          <div>
            <h2 className="max-w-[440px] text-[clamp(25px,3vw,34px)] font-light leading-[1.2]">Instale pelo terminal, sem sair do editor</h2>
            <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-5">{numeros.map(([v, l]) => <div key={l} className="flex flex-col-reverse"><dt className="text-[13px] text-[#B8B8B8]">{l}</dt><dd className="text-[28px] font-light leading-9 tabular-nums">{v}</dd></div>)}</dl>
          </div>
          <InstalarRodape itens={populares.map((e) => ({ id: `${e.publisher}.${e.name}`, nome: e.display_name }))} />
        </div>
      </div>
      <div className="mx-auto max-w-[1192px] px-4">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-[48px] md:grid-cols-3 lg:grid-cols-5">
          {cols.map(([titulo, ls]) => (
            <nav key={titulo} aria-label={titulo} className="min-w-0"><h2 className="text-[15px] font-semibold">{titulo}</h2>
              <ul className="mt-3 text-[13px] text-[#C8C8C8]">{ls.map(([l, h]) => <li key={l}><a href={h} {...externo(h)} className="lj-elo inline-block py-[5px] leading-[18px]">{l}</a></li>)}</ul></nav>
          ))}
        </div>
        {populares.length > 0 && (
          <div className="border-t border-[#333] py-7">
            <h2 className="text-[13px] text-[#B8B8B8]">Mais instaladas</h2>
            <ul className="mt-3 grid gap-px bg-[#333] sm:grid-cols-2 lg:grid-cols-4">{populares.slice(0, 4).map((e) => (
              <li key={e.id}><Link href={`/itens/${e.publisher}.${e.name}`} className="flex h-full items-center gap-3 bg-[#1B1B1B] py-3 pr-3 transition-colors hover:bg-[#262626] sm:px-3"><ExtIcon e={e} size={36} /><span className="min-w-0"><span className="block truncate text-[14px]">{e.display_name}</span><span className="text-[12px] text-[#B8B8B8]">{n(e.mk_installs)} instalações</span></span></Link></li>))}</ul>
          </div>
        )}
        <div className="lj-assina" aria-hidden="true"><Logo className="w-full" ink="#2C2C2C" acc="#E3165B" /></div>
        <div className="flex flex-wrap justify-between gap-x-10 gap-y-2 border-t border-[#333] py-6 text-[12px] leading-[18px] text-[#B8B8B8]">
          <p className="max-w-[640px]">Loja independente de Estevam Souza, sem ligação com a Microsoft. Visual Studio Code e Visual Studio Marketplace são marcas da Microsoft.</p>
          <p>Números lidos do Marketplace a cada 6 horas.</p>
        </div>
      </div>
      {/* audiência do portal de sistemas: sem cookie, só na loja (o painel e o login não passam por este rodapé) */}
      <Script src="https://sistemas.estevamsouza.com.br/m.js" data-s="lojaextensoes.sysresearch.com.br" strategy="afterInteractive" />
      <ChatSistema />
    </footer>
  );
}
