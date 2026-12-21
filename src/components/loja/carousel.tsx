"use client";
import { useRef, useState, useEffect, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Carousel({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const update = () => {
    const el = ref.current; if (!el) return;
    setEdge({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };
  useEffect(() => { update(); const el = ref.current; el?.addEventListener("scroll", update, { passive: true }); window.addEventListener("resize", update); return () => { el?.removeEventListener("scroll", update); window.removeEventListener("resize", update); }; }, []);
  const go = (d: number) => { const el = ref.current; if (el) el.scrollBy({ left: d * el.clientWidth, behavior: "smooth" }); };
  return (
    <div className="relative">
      <button type="button" onClick={() => go(-1)} disabled={edge.start} aria-label={`Anteriores em ${label}`} className="absolute -left-10 top-1/2 hidden -translate-y-1/2 text-[#0B54C4] disabled:text-[#C8C8C8] xl:block"><ChevronLeft className="size-8" strokeWidth={1.5} /></button>
      <div ref={ref} className="lj-noscroll -mx-1 grid snap-x snap-mandatory auto-cols-[minmax(170px,calc((100%-90px)/6))] grid-flow-col gap-[18px] overflow-x-auto px-1 py-2 max-lg:auto-cols-[minmax(180px,calc((100%-54px)/4))] max-sm:auto-cols-[78%]" role="list" aria-label={label}>
        {children}
      </div>
      <button type="button" onClick={() => go(1)} disabled={edge.end} aria-label={`Próximas em ${label}`} className="absolute -right-10 top-1/2 hidden -translate-y-1/2 text-[#0B54C4] disabled:text-[#C8C8C8] xl:block"><ChevronRight className="size-8" strokeWidth={1.5} /></button>
    </div>
  );
}
