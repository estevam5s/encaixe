"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
export function Menu({ rotulo, valor, itens }: { rotulo: string; valor: string; itens: { l: string; href: string; on: boolean }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const fora = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && ref.current) ref.current.open = false; };
    document.addEventListener("click", fora); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", fora); document.removeEventListener("keydown", esc); };
  }, []);
  return (
    <details ref={ref} className="lj-menu relative"><summary className="flex items-center gap-[9px] font-semibold"><span className="text-[#6B6B6B]">{rotulo}</span>{valor}<svg viewBox="0 0 10 6" className="w-[8px]" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg></summary>
      <ul className="absolute right-0 z-20 mt-2 max-h-[340px] min-w-[210px] overflow-y-auto border border-[#D6D6D6] bg-white py-1 shadow-[0_4px_14px_rgba(0,0,0,.18)] max-sm:left-0 max-sm:right-auto">{itens.map((i) => <li key={i.href}><Link href={i.href} onClick={() => { if (ref.current) ref.current.open = false; }} aria-current={i.on ? "true" : undefined} className={`block whitespace-nowrap px-4 py-[7px] hover:bg-[#F0F0F0] ${i.on ? "font-semibold" : ""}`}>{i.l}</Link></li>)}</ul>
    </details>
  );
}
