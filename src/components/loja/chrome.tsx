import Link from "next/link";
import { Search } from "lucide-react";
import { Logo } from "@/components/brand";

const TABS = [
  { href: "/", label: "VS Code", key: "inicio" },
  { href: "/busca", label: "Catálogo", key: "busca" },
  { href: "/publicar", label: "Publicar", key: "publicar" },
  { href: "/cli", label: "CLI", key: "cli" },
];

export function Header({ atual }: { atual?: string }) {
  return (
    <header>
      <div className="bg-black text-white">
        <div className="mx-auto flex h-[46px] max-w-[1160px] items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-3" aria-label="Encaixe, início">
            <Logo className="h-[22px] w-auto" ink="#FFFFFF" />
            <span className="hidden h-5 w-px bg-white/70 sm:block" aria-hidden="true" />
            <span className="hidden text-[19px] font-normal sm:block">Loja de extensões</span>
          </Link>
          <nav className="flex items-center gap-5 text-[14px]" aria-label="Conta">
            <Link href="/painel" className="hover:underline">Entrar</Link>
            <Link href="/busca" aria-label="Buscar extensões" className="grid size-8 place-items-center"><Search className="size-[20px]" strokeWidth={1.8} /></Link>
          </nav>
        </div>
      </div>
      <div className="border-b border-[#E8E8E8] bg-[#F8F8F8]">
        <div className="mx-auto flex max-w-[1160px] items-center justify-between">
          <nav className="lj-noscroll flex overflow-x-auto border-l border-[#E8E8E8]" aria-label="Seções">
            {TABS.map((t) => (
              <Link key={t.key} href={t.href} className="lj-tab max-sm:h-[50px] max-sm:px-4 max-sm:text-[15px]" aria-current={atual === t.key ? "page" : undefined}>{t.label}</Link>
            ))}
          </nav>
          <div className="hidden gap-11 pr-4 text-[18px] text-[#0B54C4] underline underline-offset-4 lg:flex">
            <Link href="/cli">Usar pela CLI</Link>
            <Link href="/publicar">Publicar extensões</Link>
          </div>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 bg-[#F2F2F2] text-[13px] text-[#4A4A4A]">
      <div className="mx-auto grid max-w-[1160px] gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo className="h-6 w-auto" ink="#101820" />
          <p className="mt-3 max-w-[260px] leading-relaxed">Vitrine e central de publicação das extensões do VS Code de Estevam Souza.</p>
        </div>
        <div>
          <h2 className="mb-3 text-[14px] font-semibold text-black">Loja</h2>
          <ul className="space-y-2">
            <li><Link href="/busca" className="hover:underline">Catálogo completo</Link></li>
            <li><Link href="/busca?ordem=recentes" className="hover:underline">Mais recentes</Link></li>
            <li><Link href="/busca?ordem=instalacoes" className="hover:underline">Mais instaladas</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-[14px] font-semibold text-black">Para quem publica</h2>
          <ul className="space-y-2">
            <li><Link href="/publicar" className="hover:underline">Como publicar</Link></li>
            <li><Link href="/cli" className="hover:underline">CLI encaixe</Link></li>
            <li><Link href="/painel" className="hover:underline">Painel</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-[14px] font-semibold text-black">Oficial</h2>
          <ul className="space-y-2">
            <li><a href="https://marketplace.visualstudio.com/publishers/EstevamSouza" target="_blank" rel="noopener" className="hover:underline">Página do publisher no Marketplace</a></li>
            <li><a href="https://github.com/estevam5s" target="_blank" rel="noopener" className="hover:underline">GitHub</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[#E0E0E0]">
        <p className="mx-auto max-w-[1160px] px-4 py-5 text-[12px] leading-relaxed text-[#6B6B6B]">
          Encaixe não é afiliado à Microsoft. Visual Studio Code e Visual Studio Marketplace são marcas da Microsoft. As instalações e notas vêm da API pública do Marketplace.
        </p>
      </div>
    </footer>
  );
}
