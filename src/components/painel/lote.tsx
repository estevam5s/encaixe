"use client";
import { useEffect, useRef, useState } from "react";
const OPS = [["destacar", "Destacar"], ["tirar_destaque", "Tirar destaque"], ["mostrar", "Mostrar na loja"], ["esconder", "Esconder"], ["arquivar", "Arquivar"], ["desarquivar", "Desarquivar"]];
/** Barra que aparece quando há extensões marcadas na tabela (fica dentro do form). */
export function Marcar() {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  const boxes = () => [...(ref.current?.closest("form")?.querySelectorAll<HTMLInputElement>('input[name="ids"]') ?? [])];
  useEffect(() => { const f = ref.current?.closest("form"); const on = () => setN(boxes().filter((b) => b.checked).length); f?.addEventListener("change", on); return () => f?.removeEventListener("change", on); }, []);
  const todas = (v: boolean) => { boxes().forEach((b) => { b.checked = v; }); setN(v ? boxes().length : 0); };
  return (
    <div ref={ref} className="mb-3 flex min-h-[30px] flex-wrap items-center gap-1.5 text-[13px]">
      <button type="button" className="cb-btn cb-btn-sm" onClick={() => todas(n === 0)}>{n ? "Desmarcar" : "Marcar todas"}</button>
      {n > 0 && <><span className="mx-2 text-muted-foreground">{n} {n === 1 ? "marcada" : "marcadas"}</span>{OPS.map(([k, l]) => <button key={k} name="op" value={k} className="cb-btn cb-btn-sm">{l}</button>)}</>}
    </div>
  );
}
