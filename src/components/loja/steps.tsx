import type { ReactNode } from "react";

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="relative space-y-10 border-l-2 border-[#E5E5E5] pl-8 [counter-reset:passo]">{children}</ol>;
}
export function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="relative [counter-increment:passo] before:absolute before:-left-[49px] before:top-0 before:grid before:size-8 before:place-items-center before:bg-[#101820] before:text-[14px] before:font-bold before:text-white before:content-[counter(passo)]">
      <h3 className="text-[20px] font-semibold leading-8">{title}</h3>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-[#333]">{children}</div>
    </li>
  );
}
export function Cmd({ lines }: { lines: (string | [string, string])[] }) {
  return (
    <pre className="cmd" aria-label="Comandos">
      {lines.map((l, i) => typeof l === "string"
        ? <div key={i}><span className="p">$ </span>{l}</div>
        : <div key={i} className="c">{l[1]}</div>)}
    </pre>
  );
}
export function PageHead({ kicker, title, lead }: { kicker: string; title: string; lead: string }) {
  return (
    <section className="bg-[#F0F0F0]">
      <div className="mx-auto max-w-[1160px] px-4 pb-12 pt-14">
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#D93A17]">{kicker}</p>
        <h1 className="mt-2 max-w-[820px] text-[clamp(30px,4vw,44px)] font-light leading-tight">{title}</h1>
        <p className="mt-4 max-w-[720px] text-[17px] leading-relaxed text-[#333]">{lead}</p>
      </div>
    </section>
  );
}
