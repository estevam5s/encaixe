"use client";
import { useEffect, useState } from "react";
import { setPrefs, type Palette, type Theme } from "./shell";

const PALS: { k: Palette; l: string; c: string[] }[] = [
  { k: "pastel", l: "Pastel", c: ["#a9d2f1", "#a7e1ca", "#f6b4a3", "#f1e08f"] },
  { k: "ocean", l: "Oceano", c: ["#9fcbef", "#9fdce0", "#8fc6d6", "#cfe3f5"] },
  { k: "sage", l: "Sálvia", c: ["#cfe3c8", "#9ccdb2", "#e6e2c6", "#2f6b4f"] },
  { k: "mono", l: "Preto e branco", c: ["#121212", "#ffffff", "#d2d2cd", "#e2e2de"] },
];

export function Appearance() {
  const [pal, setPal] = useState<Palette>("pastel");
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => { setPal((localStorage.getItem("enc-palette") as Palette) || "pastel"); setTheme((localStorage.getItem("enc-theme") as Theme) || "light"); }, []);
  return (
    <div className="grid gap-5">
      <div role="radiogroup" aria-label="Paleta" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PALS.map((p) => (
          <button key={p.k} type="button" role="radio" aria-checked={pal === p.k} onClick={() => { setPal(p.k); setPrefs({ palette: p.k }); }}
            className={`flex items-center gap-2.5 rounded-[14px] p-2.5 text-left text-[13px] font-semibold ${pal === p.k ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)]"}`}>
            <span className="grid h-8 w-8 flex-none grid-cols-2 overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">{p.c.map((c) => <i key={c} style={{ background: c }} />)}</span>{p.l}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Tema" className="flex gap-2">
        {(["light", "dark"] as Theme[]).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={theme === t} onClick={() => { setTheme(t); setPrefs({ theme: t }); }} className={`cb-btn ${theme === t ? "cb-btn-ink" : ""}`}>{t === "light" ? "Claro" : "Escuro"}</button>
        ))}
      </div>
      <p className="cb-muted text-[12.5px]">Fica guardado neste navegador.</p>
    </div>
  );
}
