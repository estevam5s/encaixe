"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid, Package, Upload, Rocket, ChartColumn, KeyRound, ShieldCheck, Settings, Moon, Sun, LogOut, Search, Store, Menu, X, MessageSquareText, ListChecks, BookOpen, Terminal, Code2, GitBranch,
} from "lucide-react";
import { Simbolo } from "@/components/brand";
import { logoutAction } from "@/app/painel/actions";

export type Theme = "light" | "dark";
type Item = { id: string; nome: string };

const GRUPOS = [
  { t: null, itens: [
    { href: "/painel", label: "Visão geral", icon: LayoutGrid, exact: true },
    { href: "/painel/extensoes", label: "Extensões", icon: Package },
    { href: "/painel/enviar", label: "Enviar .vsix", icon: Upload },
    { href: "/painel/publicacoes", label: "Publicações", icon: Rocket },
    { href: "/painel/github", label: "GitHub", icon: GitBranch },
  ] },
  { t: "Acompanhar", itens: [
    { href: "/painel/estatisticas", label: "Estatísticas", icon: ChartColumn },
    { href: "/painel/qualidade", label: "Qualidade", icon: ListChecks },
    { href: "/painel/avaliacoes", label: "Avaliações", icon: MessageSquareText },
  ] },
  { t: "Publicar", itens: [
    { href: "/painel/tokens", label: "CLI e tokens", icon: KeyRound },
    { href: "/publicar", label: "Como publicar", icon: BookOpen },
    { href: "/cli", label: "Guia da CLI", icon: Terminal },
  ] },
  { t: "Sistema", itens: [
    { href: "/painel/seguranca", label: "Segurança", icon: ShieldCheck },
    { href: "/painel/configuracoes", label: "Configurações", icon: Settings },
  ] },
] as { t: string | null; itens: { href: string; label: string; icon: typeof Menu; exact?: boolean }[] }[];

export function setPrefs(d: { theme: Theme }) {
  localStorage.setItem("enc-theme", d.theme);
  window.dispatchEvent(new CustomEvent("enc-prefs", { detail: d }));
}
function useTheme() {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    const t = localStorage.getItem("enc-theme") as Theme | null;
    setTheme(t ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
    const on = (e: Event) => setTheme((e as CustomEvent).detail.theme);
    window.addEventListener("enc-prefs", on);
    return () => window.removeEventListener("enc-prefs", on);
  }, []);
  return theme;
}

/** Busca rápida (Cmd+K ou Ctrl+K): extensões, código-fonte e páginas. */
function Paleta({ open, close, exts }: { open: boolean; close: () => void; exts: Item[] }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [term, setTerm] = useState("");
  const [sel, setSel] = useState(0);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) { setTerm(""); setSel(0); d.showModal(); } if (!open && d.open) d.close(); }, [open]);
  const list = useMemo(() => {
    const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const t = n(term.trim());
    const pages = GRUPOS.flatMap((g) => g.itens).map((i) => ({ k: i.href, l: i.label, s: "Página", icon: i.icon, href: i.href }));
    const es = exts.flatMap((e) => [
      { k: e.id, l: e.nome, s: e.id, icon: Package, href: `/painel/extensoes/${e.id}` },
      { k: e.id + "#c", l: `Código de ${e.nome}`, s: e.id, icon: Code2, href: `/painel/extensoes/${e.id}/codigo` },
    ]);
    return [...pages, ...es].filter((x) => !t || n(x.l + " " + x.s).includes(t)).slice(0, 40);
  }, [term, exts]);
  const go = (href: string) => { close(); router.push(href); };
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => { if (e.target === ref.current) close(); }} aria-label="Busca rápida"
      className="m-auto mt-[12vh] w-[min(620px,calc(100vw-24px))] rounded-[22px] border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/40">
      <div className="flex items-center gap-2.5 border-b border-border px-4">
        <Search size={17} className="text-muted-foreground" />
        <input value={term} onChange={(e) => { setTerm(e.target.value); setSel(0); }} placeholder="Extensão, código ou página" aria-label="Buscar" className="h-[52px] flex-1 bg-transparent text-[15px] outline-none"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(list.length - 1, s + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
            if (e.key === "Enter" && list[sel]) { e.preventDefault(); go(list[sel].href); }
          }} />
        <kbd className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">esc</kbd>
      </div>
      <ul className="cb-scroll max-h-[52vh] overflow-y-auto p-2">
        {list.map((x, i) => (
          <li key={x.k}><button type="button" onClick={() => go(x.href)} onPointerMove={() => setSel(i)} className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left text-[13.5px] ${i === sel ? "bg-muted" : ""}`}>
            <x.icon size={16} className="shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate font-medium">{x.l}</span><span className="cb-faint max-w-[45%] truncate text-[12px]">{x.s}</span>
          </button></li>
        ))}
        {!list.length && <li className="cb-muted px-3 py-6 text-center text-[13.5px]">Nada com esse nome.</li>}
      </ul>
    </dialog>
  );
}

export function Shell({ admin, pending, exts, children }: { admin: { name: string; email: string }; pending: number; exts: Item[]; children: ReactNode }) {
  const path = usePathname();
  const theme = useTheme();
  const [menu, setMenu] = useState(false);
  const [busca, setBusca] = useState(false);
  useEffect(() => { setMenu(false); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setBusca((b) => !b); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  const active = (n: { href: string; exact?: boolean }) => (n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/"));
  const lateral = (
    <>
      <Link href="/painel" className="flex items-center gap-2.5 px-2" aria-label="Encaixe: visão geral">
        <span className="grid size-9 place-items-center rounded-[11px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"><Simbolo className="size-5" ink="currentColor" /></span>
        <span className="leading-tight"><b className="block text-[15px] font-semibold tracking-[-0.03em]">Encaixe</b><small className="cb-muted text-[12px]">Extensões do VS Code</small></span>
      </Link>
      <button type="button" onClick={() => setBusca(true)} className="cb-btn cb-btn-sm mt-5 !h-9 w-full !justify-between !font-normal text-muted-foreground"><span className="flex items-center gap-2"><Search size={14} /> Buscar</span><kbd className="text-[11px]">⌘K</kbd></button>
      <nav aria-label="Seções do painel" className="cb-scroll mt-4 min-h-0 flex-1 overflow-y-auto">
        {GRUPOS.map((g, gi) => (
          <div key={gi} className={gi ? "mt-5" : ""}>
            {g.t && <p className="cb-faint mb-1 px-[11px] text-[12px]">{g.t}</p>}
            <ul className="grid gap-0.5">
              {g.itens.map((n) => (
                <li key={n.href}><Link href={n.href} className="cb-nav" aria-current={active(n) ? "page" : undefined}><n.icon size={16} strokeWidth={1.8} aria-hidden="true" />{n.label}
                  {n.href === "/painel/publicacoes" && pending > 0 && <span className="cb-num ml-auto rounded-md bg-[var(--cb-warn-soft)] px-1.5 text-[11px] text-[var(--cb-warn)]">{pending}</span>}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mt-4 border-t border-border pt-3">
        <p className="truncate px-2 text-[13px] font-medium" title={admin.email}>{admin.name}</p>
        <div className="mt-2 flex gap-1">
          <button type="button" className="cb-btn cb-btn-sm cb-btn-ghost flex-1" onClick={() => setPrefs({ theme: theme === "dark" ? "light" : "dark" })}>{theme === "dark" ? <Sun size={15} /> : <Moon size={15} />} {theme === "dark" ? "Claro" : "Escuro"}</button>
          <form action={logoutAction} className="flex-1"><button className="cb-btn cb-btn-sm cb-btn-ghost w-full"><LogOut size={15} /> Sair</button></form>
        </div>
      </div>
    </>
  );
  return (
    <div className={`cb min-h-[100dvh] ${theme === "dark" ? "dark" : ""}`}>
      <Paleta open={busca} close={() => setBusca(false)} exts={exts} />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] flex-col border-r border-border bg-background/85 px-3 py-5 backdrop-blur lg:flex">{lateral}</aside>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
        <button type="button" aria-label="Abrir menu" onClick={() => setMenu(true)} className="cb-btn cb-btn-sm cb-btn-ghost !px-2"><Menu size={19} /></button>
        <b className="text-[15px] font-semibold">Encaixe</b>
        <button type="button" aria-label="Buscar" onClick={() => setBusca(true)} className="cb-btn cb-btn-sm cb-btn-ghost ml-auto !px-2"><Search size={18} /></button>
        <Link href="/" aria-label="Loja" className="cb-btn cb-btn-sm cb-btn-ghost !px-2"><Store size={18} /></Link>
      </header>
      {menu && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-black/40" onClick={() => setMenu(false)} />
          <div className="relative flex h-full w-[270px] flex-col border-r border-border bg-background px-3 py-5"><button type="button" aria-label="Fechar" onClick={() => setMenu(false)} className="absolute right-3 top-6"><X size={18} /></button>{lateral}</div>
        </div>
      )}
      <main className="px-4 pb-14 pt-6 sm:px-6 lg:ml-[236px] lg:px-8 lg:pt-8"><div className="mx-auto max-w-[1480px]">{children}</div></main>
    </div>
  );
}
