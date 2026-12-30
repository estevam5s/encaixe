"use client";
import { useState } from "react";

/** Comando pronto para instalar uma extensão pelo terminal, com escolha e cópia. */
export function InstalarRodape({ itens }: { itens: { id: string; nome: string }[] }) {
  const [id, setId] = useState(itens[0]?.id ?? "");
  const [aviso, setAviso] = useState("");
  if (!id) return null;
  const comando = `code --install-extension ${id}`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(comando); setAviso("Copiado"); } catch { setAviso("Selecione e copie"); }
    setTimeout(() => setAviso(""), 1800);
  };
  return (
    <div className="min-w-0">
      <label htmlFor="rd-ext" className="text-[13px] text-[#B8B8B8]">Extensão</label>
      <select id="rd-ext" value={id} onChange={(e) => setId(e.target.value)} className="mt-1.5 block h-[40px] w-full border border-[#4A4A4A] bg-black px-3 text-[14px] text-white">
        {itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
      </select>
      <div className="mt-2 flex border border-[#4A4A4A] bg-black">
        <code className="lj-noscroll min-w-0 flex-1 overflow-x-auto whitespace-nowrap px-3 py-[11px] font-mono text-[13px] text-white"><span className="select-none text-[#FF6E9C]">$ </span>{comando}</code>
        <button type="button" onClick={copiar} className="w-[92px] shrink-0 bg-acc text-[13px] font-semibold text-white transition-colors hover:bg-acc-ink">{aviso ? "Copiado" : "Copiar"}</button>
      </div>
      <p role="status" className="sr-only">{aviso}</p>
    </div>
  );
}
