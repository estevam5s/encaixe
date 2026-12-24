"use client";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";

const Seta = ({ d }: { d: 1 | -1 }) => <svg viewBox="0 0 12 20" className="h-[20px] w-[12px]" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d={d > 0 ? "M1.5 1.5L10 10l-8.5 8.5" : "M10.5 1.5L2 10l8.5 8.5"} /></svg>;
/** Seis cartões por página, com setas do lado de fora, como no Marketplace. */
export function Carousel({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [e, setE] = useState({ a: true, b: false });
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const u = () => setE({ a: el.scrollLeft < 4, b: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    u(); el.addEventListener("scroll", u, { passive: true }); const ro = new ResizeObserver(u); ro.observe(el);
    return () => { el.removeEventListener("scroll", u); ro.disconnect(); };
  }, []);
  const go = (d: number) => { const el = ref.current; if (el) el.scrollBy({ left: d * (el.clientWidth + 14), behavior: "smooth" }); };
  const b = "absolute top-1/2 hidden -translate-y-1/2 p-2 text-[#005A9E] disabled:text-[#C8C8C8] min-[1250px]:block";
  return (
    <div className="relative">
      {!(e.a && e.b) && <button type="button" onClick={() => go(-1)} disabled={e.a} aria-label={`Anteriores em ${label}`} className={`${b} -left-[36px]`}><Seta d={-1} /></button>}
      <div ref={ref} className="lj-noscroll -m-1 grid snap-x auto-cols-[182px] grid-flow-col gap-[13.6px] overflow-x-auto scroll-px-1 p-1" role="list" aria-label={label}>{Children.map(children, (c, i) => <div role="listitem" key={i} className="snap-start">{c}</div>)}</div>
      {!(e.a && e.b) && <button type="button" onClick={() => go(1)} disabled={e.b} aria-label={`Próximas em ${label}`} className={`${b} -right-[36px]`}><Seta d={1} /></button>}
    </div>
  );
}
