import Link from "next/link";
import Script from "next/script";
import ChatSistema from "@/components/chat-sistema";
import { Logo } from "@/components/brand";
import { currentAdmin } from "@/lib/auth";
import { LEGAL_LINKS } from "@/lib/legal-links";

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

export async function Footer() {
  const a = await currentAdmin();
  const cols: [string, [string, string][]][] = [
    ["Extensões", [["Todas", "/busca"], ["Mais instaladas", "/busca?ordem=instalacoes"], ["Adicionadas recentemente", "/busca?ordem=recentes"]]],
    ["Links", [["Página no Visual Studio Marketplace", "https://marketplace.visualstudio.com/publishers/EstevamSouza"], ["GitHub", "https://github.com/estevam5s"], ["Baixar o VS Code", "https://code.visualstudio.com/download"]]],
    ["Ajuda", [["Como instalar uma extensão", "https://code.visualstudio.com/docs/configure/extensions/extension-marketplace"], ["Instalar de um .vsix", "https://code.visualstudio.com/docs/configure/extensions/extension-marketplace#_install-from-a-vsix"]]],
    ["Documentos", LEGAL_LINKS.map(([h, t]) => [t, h])],
    ...(a ? [["Para quem publica", [["Painel", "/painel"], ["Como publicar", "/publicar"], ["Guia da CLI", "/cli"]]] as [string, [string, string][]]] : []),
  ];
  return (
    <footer className="bg-white text-[#424242]">
      <div className="mx-auto max-w-[1192px] px-6 pb-9 pt-9">
        <div className="flex flex-wrap gap-x-[70px] gap-y-8">{cols.map(([t, ls]) => <div key={t} className="min-w-[150px]"><h2 className="text-[17px]">{t}</h2><ul className="mt-2.5 space-y-[6px] text-[12px]">{ls.map(([l, h]) => <li key={l}><a href={h} {...(h.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})} className="hover:underline">{l}</a></li>)}</ul></div>)}</div>
        {/* audiência do portal de sistemas: sem cookie, só na loja (o painel e o login não passam por este rodapé) */}
        <Script src="https://sistemas.estevamsouza.com.br/m.js" data-s="lojaextensoes.sysresearch.com.br" strategy="afterInteractive" />
        <ChatSistema />
        <p className="mt-14 text-right text-[12px] max-sm:text-left">Loja independente de Estevam Souza, sem ligação com a Microsoft. Visual Studio Code e Visual Studio Marketplace são marcas da Microsoft.</p>
      </div>
    </footer>
  );
}
