"use client";
import { useEffect, useState } from "react";
import { setPrefs, type Theme } from "./shell";

export function Appearance() {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => { setTheme((localStorage.getItem("enc-theme") as Theme) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")); }, []);
  return (
    <div>
      <div role="radiogroup" aria-label="Tema" className="flex gap-2">
        {(["light", "dark"] as Theme[]).map((t) => <button key={t} type="button" role="radio" aria-checked={theme === t} onClick={() => { setTheme(t); setPrefs({ theme: t }); }} className={`cb-btn ${theme === t ? "cb-btn-ink" : ""}`}>{t === "light" ? "Claro" : "Escuro"}</button>)}
      </div>
      <p className="mt-3 text-[12.5px] text-muted-foreground">Fica guardado neste navegador.</p>
    </div>
  );
}
