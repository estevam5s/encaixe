"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid, Package, Upload, Rocket, ChartColumn, IdCard, KeyRound, ShieldCheck, Settings, Moon, Sun, LogOut, Search, Store, Menu, X, MessageSquareText, ListChecks, BookOpen, Terminal, Code2, GitBranch, Pin, PinOff, ExternalLink,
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
    { href: "/painel/conta", label: "Conta e token", icon: IdCard },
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

/** Barra lateral do computador: encolhida em ícones, abre com o mouse ou o teclado e fecha ao sair.
    `fixa` fica num cookie para o servidor já desenhar a largura certa, sem pulo ao carregar. */
function useLateral(inicial: boolean) {
  const [fixa, setFixa] = useState(inicial);
  const [sobre, setSobre] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const daqui = (v: boolean, ms: number) => { clearTimeout(espera.current); espera.current = setTimeout(() => setSobre(v), ms); };
  useEffect(() => () => clearTimeout(espera.current), []);
  const fixar = (v: boolean) => {
    setFixa(v); clearTimeout(espera.current); setSobre(false);
    document.cookie = `enc-lateral=${v ? "fixa" : "solta"};path=/painel;max-age=31536000;samesite=lax`;
  };
  return {
    fixa, aberta: fixa || sobre, fixar,
    eventos: {
      onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== "touch") daqui(true, 70); },
      onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType !== "touch") daqui(false, 160); },
      onFocus: (e: React.FocusEvent) => { if ((e.target as HTMLElement).matches(":focus-visible")) daqui(true, 0); },
      onBlur: (e: React.FocusEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) daqui(false, 60); },
      onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Escape") daqui(false, 0); },
    },
  };
}

export function Shell({ admin, pending, exts, fixa: fixaInicial, children }: { admin: { name: string; email: string }; pending: number; exts: Item[]; fixa: boolean; children: ReactNode }) {
  const path = usePathname();
  const theme = useTheme();
  const [menu, setMenu] = useState(false);
  const [busca, setBusca] = useState(false);
  const { fixa, aberta, fixar, eventos } = useLateral(fixaInicial);
  useEffect(() => { setMenu(false); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setBusca((b) => !b); }
      if ((e.metaKey || e.ctrlKey) && e.key === "b") { e.preventDefault(); fixar(!fixa); }
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  const active = (n: { href: string; exact?: boolean }) => (n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/"));
  const lateral = (celular: boolean) => (
    <>
      <div className="flex h-10 items-center">
        <Link href="/painel" className="flex min-w-0 flex-1 items-center gap-3" aria-label="Encaixe: visão geral">
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"><Simbolo className="size-5" ink="currentColor" /></span>
          <span className="cb-rot leading-tight"><b className="block text-[15px] font-semibold tracking-[-0.03em]">Encaixe</b><small className="cb-muted text-[12px]">Extensões do VS Code</small></span>
        </Link>
        {!celular && (
          <button type="button" onClick={() => fixar(!fixa)} aria-pressed={fixa} tabIndex={aberta ? 0 : -1} title={fixa ? "Soltar o menu (⌘B)" : "Fixar o menu aberto (⌘B)"} aria-label={fixa ? "Soltar o menu" : "Fixar o menu aberto"}
            className={`cb-rot grid size-8 shrink-0 place-items-center rounded-[10px] border transition-colors ${fixa ? "border-transparent bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
            {fixa ? <PinOff size={14} /> : <Pin size={14} />}
          </button>
        )}
      </div>
      <button type="button" onClick={() => setBusca(true)} title="Buscar (⌘K)" aria-label="Buscar" className="mt-5 flex h-10 w-full shrink-0 items-center gap-3 overflow-hidden rounded-[12px] border border-border bg-card px-[11px] text-[13px] text-muted-foreground transition-colors hover:border-[var(--cb-line-2)] hover:text-foreground">
        <Search size={16} className="shrink-0" /><span className="cb-rot flex-1 text-left">Buscar</span><kbd className="cb-rot rounded-md bg-muted px-1.5 py-0.5 text-[11px]">⌘K</kbd>
      </button>
      <nav aria-label="Seções do painel" className="cb-noscroll -mx-1 mt-3 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-1 pb-2">
        {GRUPOS.map((g, gi) => (
          <div key={gi} className={gi ? "mt-2" : ""}>
            {g.t && <p className="cb-grupo"><span className="cb-rot">{g.t}</span></p>}
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
              {g.itens.map((n) => {
                const on = active(n), selo = n.href === "/painel/publicacoes" && pending > 0;
                return (
                  <li key={n.href}><Link href={n.href} className="cb-nav" title={aberta || celular ? undefined : n.label} aria-current={on ? "page" : undefined}>
                    <span className="relative shrink-0"><n.icon size={17} strokeWidth={1.8} aria-hidden="true" />{selo && !aberta && !celular && <i className="absolute -right-1 -top-1 size-2 rounded-full bg-[var(--cb-c5)]" />}</span>
                    <span className="cb-rot flex-1 truncate">{n.label}</span>
                    {selo && <span className="cb-rot cb-num rounded-md bg-[var(--cb-warn-soft)] px-1.5 text-[11px] text-[var(--cb-warn)]">{pending}</span>}
                    {!n.href.startsWith("/painel") && <ExternalLink size={12} className="cb-rot cb-faint shrink-0" aria-hidden="true" />}
                  </Link></li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-border pt-2">
        <Link href="/" className="cb-nav" title="Ver a loja"><Store size={17} strokeWidth={1.8} className="shrink-0" /><span className="cb-rot">Ver a loja</span></Link>
        <button type="button" className="cb-nav w-full" title={theme === "dark" ? "Tema claro" : "Tema escuro"} onClick={() => setPrefs({ theme: theme === "dark" ? "light" : "dark" })}>{theme === "dark" ? <Sun size={17} className="shrink-0" /> : <Moon size={17} className="shrink-0" />}<span className="cb-rot">{theme === "dark" ? "Tema claro" : "Tema escuro"}</span></button>
        <div className="mt-1 flex h-11 items-center gap-3 overflow-hidden px-[4px]">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--cb-primary-soft)] text-[12.5px] font-semibold text-[var(--cb-primary)]" title={admin.name}>{admin.name.slice(0, 1).toUpperCase()}</span>
          <span className="cb-rot min-w-0 flex-1 leading-tight"><b className="block truncate text-[13px] font-medium">{admin.name}</b><small className="cb-faint block truncate text-[11.5px]">{admin.email}</small></span>
          <form action={logoutAction} className="cb-rot"><button tabIndex={aberta || celular ? 0 : -1} aria-label="Sair" title="Sair" className="grid size-8 place-items-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"><LogOut size={15} /></button></form>
        </div>
      </div>
    </>
  );
  return (
    <div className={`cb min-h-[100dvh] ${theme === "dark" ? "dark" : ""}`} data-lateral={aberta ? "aberta" : "fechada"}>
      <Paleta open={busca} close={() => setBusca(false)} exts={exts} />
      <aside {...eventos} className="cb-lateral fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden border-r border-border bg-background px-3 pb-3 pt-4 lg:flex">{lateral(false)}</aside>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
        <button type="button" aria-label="Abrir menu" aria-expanded={menu} onClick={() => setMenu(true)} className="cb-btn cb-btn-sm cb-btn-ghost !px-2"><Menu size={19} /></button>
        <b className="text-[15px] font-semibold">Encaixe</b>
        <button type="button" aria-label="Buscar" onClick={() => setBusca(true)} className="cb-btn cb-btn-sm cb-btn-ghost ml-auto !px-2"><Search size={18} /></button>
        <Link href="/" aria-label="Loja" className="cb-btn cb-btn-sm cb-btn-ghost !px-2"><Store size={18} /></Link>
      </header>
      {menu && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Fechar menu" className="cb-veu absolute inset-0 bg-black/40" onClick={() => setMenu(false)} />
          <div className="cb-gaveta relative flex h-full w-[284px] flex-col border-r border-border bg-background px-3 py-4"><button type="button" aria-label="Fechar" onClick={() => setMenu(false)} className="absolute right-3 top-6 z-10"><X size={18} /></button>{lateral(true)}</div>
        </div>
      )}
      <main className="cb-corpo px-4 pb-14 pt-6 sm:px-6 lg:pt-7"><div className="w-full">{children}</div></main>
    </div>
  );
}
