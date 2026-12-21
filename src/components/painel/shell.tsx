"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import {
  LayoutGrid, Package, Upload, Rocket, ChartColumn, KeyRound, ShieldCheck, Settings, Moon, Sun, LogOut, Search, Store,
} from "lucide-react";
import { Simbolo } from "@/components/brand";
import { logoutAction } from "@/app/painel/actions";

export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export type Palette = "mono" | "pastel" | "ocean" | "sage";
export type Theme = "light" | "dark";

const NAV = [
  { href: "/painel", label: "Visão geral", icon: LayoutGrid, exact: true },
  { href: "/painel/extensoes", label: "Extensões", icon: Package },
  { href: "/painel/enviar", label: "Enviar .vsix", icon: Upload },
  { href: "/painel/publicacoes", label: "Publicações", icon: Rocket },
  { href: "/painel/estatisticas", label: "Estatísticas", icon: ChartColumn },
  { href: "/painel/tokens", label: "CLI e tokens", icon: KeyRound },
  { href: "/painel/seguranca", label: "Segurança", icon: ShieldCheck },
  { href: "/painel/configuracoes", label: "Configurações", icon: Settings },
];
const TABS = NAV.slice(0, 5);

function usePrefs() {
  const [theme, setTheme] = useState<Theme>("light");
  const [palette, setPalette] = useState<Palette>("pastel");
  useEffect(() => {
    const t = localStorage.getItem("enc-theme") as Theme | null;
    const p = localStorage.getItem("enc-palette") as Palette | null;
    if (t) setTheme(t); else if (matchMedia("(prefers-color-scheme: dark)").matches) setTheme("dark");
    if (p) setPalette(p);
    const on = (e: Event) => { const d = (e as CustomEvent).detail as { theme?: Theme; palette?: Palette }; if (d.theme) setTheme(d.theme); if (d.palette) setPalette(d.palette); };
    window.addEventListener("enc-prefs", on);
    return () => window.removeEventListener("enc-prefs", on);
  }, []);
  return { theme, palette, setTheme: (t: Theme) => { setTheme(t); localStorage.setItem("enc-theme", t); } };
}

export function setPrefs(d: { theme?: Theme; palette?: Palette }) {
  if (d.theme) localStorage.setItem("enc-theme", d.theme);
  if (d.palette) localStorage.setItem("enc-palette", d.palette);
  window.dispatchEvent(new CustomEvent("enc-prefs", { detail: d }));
}

export function Shell({ admin, pending, children }: { admin: { name: string; email: string }; pending: number; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { theme, palette, setTheme } = usePrefs();
  const active = (n: { href: string; exact?: boolean }) => (n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/"));
  const initials = admin.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <MotionConfig reducedMotion="user">
      <div data-theme={theme} data-palette={palette} className="cb relative isolate min-h-[100dvh] w-full min-w-0 overflow-x-clip lg:h-[100dvh] lg:overflow-hidden" style={{ fontFamily: "'Urbanist Variable','Urbanist','Segoe UI',system-ui,sans-serif" }}>
        <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true"><i /><i /><i /></div>
        <div className="relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
          {/* dock: pílula escura na esquerda (lg+), barra embaixo no celular */}
          <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
            <motion.nav aria-label="Seções do painel" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
              className="cb-noscroll relative flex max-w-[calc(100vw-24px)] gap-1 overflow-x-auto rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:overflow-visible lg:p-2 [.cb[data-theme=dark]_&]:backdrop-blur-[18px]">
              {NAV.map((n, i) => (
                <div key={n.href} className="contents">
                  {i === 5 && <span className="mx-1 my-2.5 w-px shrink-0 bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true" />}
                  <Link href={n.href} aria-label={n.label} aria-current={active(n) ? "page" : undefined} className="cb-dock-btn shrink-0">
                    <n.icon size={18} aria-hidden="true" />
                    {n.href === "/painel/publicacoes" && pending > 0 && <span className="absolute right-px top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-coral)] px-[5px] text-center text-[11px] font-bold leading-[18px] text-[#14202a]">{pending}</span>}
                    <span className="cb-tipr">{n.label}</span>
                  </Link>
                </div>
              ))}
              <span className="mx-1 my-2.5 w-px shrink-0 bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true" />
              <button type="button" className="cb-dock-btn shrink-0" aria-label="Trocar tema" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                <motion.span key={theme} className="inline-flex" initial={{ opacity: 0, scale: 0.8, rotate: -30 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.45 }}>
                  {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                </motion.span>
                <span className="cb-tipr">Tema {theme === "dark" ? "claro" : "escuro"}</span>
              </button>
              <form action={logoutAction} className="contents">
                <button className="cb-dock-btn shrink-0" aria-label="Sair"><LogOut size={18} /><span className="cb-tipr">Sair</span></button>
              </form>
            </motion.nav>
          </div>

          <motion.header initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EXPO }}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]">
            <Link href="/painel" className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px]" aria-label="Encaixe: visão geral">
              <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"><Simbolo className="h-6 w-6" ink="currentColor" /></span>
              <span className="grid min-w-0 leading-[1.2]">
                <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">Encaixe</b>
                <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">Extensões do VS Code</small>
              </span>
            </Link>
            <nav aria-label="Atalhos" className="hidden min-w-0 justify-self-center rounded-full bg-[var(--cb-glass)] p-1 shadow-[inset_0_0_0_1px_var(--cb-rim),var(--cb-shadow)] backdrop-blur-md lg:block">
              <ul className="flex">
                {TABS.map((t) => {
                  const on = active(t);
                  return (
                    <li key={t.href} className="relative">
                      {on && <motion.span layoutId="enc-pill" className="absolute inset-0 rounded-full bg-[var(--cb-pill)]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                      <Link href={t.href} aria-current={on ? "page" : undefined} className={`relative z-10 flex h-9 items-center whitespace-nowrap rounded-full px-4 text-[13.5px] font-semibold transition-colors ${on ? "text-[var(--cb-on-pill)]" : "cb-muted hover:text-[var(--cb-text)]"}`}>{t.label}</Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="flex items-center gap-2">
              <form onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("q"); router.push(`/painel/extensoes?q=${encodeURIComponent(String(v || ""))}`); }} className="relative max-md:hidden" role="search">
                <Search size={16} className="cb-faint pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <label htmlFor="enc-q" className="sr-only">Buscar extensão</label>
                <input id="enc-q" name="q" placeholder="Buscar extensão" className="cb-input w-[220px] !rounded-full pl-9 xl:w-[260px]" />
              </form>
              <Link href="/" className="cb-btn cb-btn-ghost !px-3 max-sm:hidden" aria-label="Abrir a loja pública"><Store size={16} /> <span className="max-xl:hidden">Loja</span></Link>
              <Link href="/painel/enviar" className="cb-btn cb-btn-ink max-sm:!px-3"><Upload size={16} /> <span className="max-sm:hidden">Enviar .vsix</span></Link>
              <span className="cb-av h-10 w-10 text-[12px]" style={{ ["--h" as string]: "210" }} title={`${admin.name} (${admin.email})`}>{initials}</span>
            </div>
          </motion.header>

          <main className="cb-scroll min-h-0 flex-1 px-4 pb-28 sm:px-6 lg:overflow-y-auto lg:pb-8 lg:pl-[104px] lg:pr-7">
            {children}
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
