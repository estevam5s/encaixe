"use client";
import { useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { CountUp, Delta, RevenueChart, Tooltip, type TipApi, type TipRef } from "@/components/ui/analytics-bento";

export const MONO = "'Geist Mono Variable', ui-monospace, SFMono-Regular, Menlo, monospace";
const nf = (n: number) => Math.round(n).toLocaleString("pt-BR");
export type Fmt = "num" | "compact" | "nota" | "pct";
const FMT: Record<Fmt, (n: number) => string> = {
  num: nf, nota: (n) => n.toFixed(1).replace(".", ","), pct: (n) => `${Math.round(n)}%`,
  compact: (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} mi` : n >= 1e4 ? `${Math.round(n / 1e3)} mil` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(".", ",")} mil` : nf(n)),
};

export function Land({ className = "", children, label }: { i?: number; className?: string; children: ReactNode; label?: string }) {
  return <section aria-label={label} className={className}>{children}</section>;
}
export function InfoDot({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex" tabIndex={0}>
      <Info size={13} className="cb-faint" aria-hidden="true" />
      <span role="tooltip" className="pointer-events-none absolute left-1/2 top-[calc(100%+8px)] z-30 w-[220px] max-w-[60vw] -translate-x-1/2 rounded-xl border border-border bg-popover px-3 py-2 text-[12px] font-normal leading-snug text-muted-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus:opacity-100">{text}</span>
    </span>
  );
}

/** Número grande no estilo do cartão de receita do AnalyticsBento. */
export function KpiTile({ label, tip, value, fmt = "num", delta, foot, children }: { i?: number; tone?: string; label: string; tip?: string; value: number; fmt?: Fmt; delta?: string; foot?: ReactNode; children?: ReactNode }) {
  return (
    <article className="cb-pane min-w-0 p-5">
      <h2 className="flex items-center gap-1.5 text-[13px] font-normal text-muted-foreground">{label} {tip && <InfoDot text={tip} />}</h2>
      <p className="cb-num mt-2.5 text-[30px] leading-none max-sm:text-[25px]">{fmt === "num" ? <CountUp value={value} /> : FMT[fmt](value)}{delta && <Delta className="ml-2 align-[4px] text-xs">{delta}</Delta>}</p>
      {foot && <div className="mt-2 text-[12.5px] text-muted-foreground">{foot}</div>}
      {children}
    </article>
  );
}

export function Pane({ title, tip, action, children, className = "" }: { title?: string; tip?: string; action?: ReactNode; children: ReactNode; className?: string; i?: number }) {
  return (
    <section aria-label={title} className={`cb-pane p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex min-h-[30px] flex-wrap items-center justify-between gap-2">
          {title && <h2 className="flex items-center gap-1.5 text-[17px] font-semibold tracking-[-0.02em]">{title} {tip && <InfoDot text={tip} />}</h2>}{action}
        </header>
      )}
      {children}
    </section>
  );
}
export function PageTitle({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="text-[27px] font-semibold leading-tight tracking-[-0.035em]">{title}</h1>{sub && <p className="mt-1 text-[14px] text-muted-foreground">{sub}</p>}</div>
      {children && <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{children}</div>}
    </div>
  );
}

const COR: Record<string, string> = { up: "bg-[var(--cb-up-soft)] text-[var(--cb-up)]", warn: "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]", down: "bg-[var(--cb-down-soft)] text-[var(--cb-down)]", sea: "bg-[var(--cb-sea-soft)] text-[var(--cb-sea)]", well: "bg-muted text-muted-foreground" };
const BADGE: Record<string, string> = { publicada: "up", ok: "up", rascunho: "warn", na_fila: "warn", aviso: "warn", agendada: "sea", publicando: "sea", falhou: "down", erro: "down" };
const TXT: Record<string, string> = { na_fila: "na fila" };
export function Badge({ k, children }: { k: string; children?: ReactNode }) {
  return <span className={`inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[11.5px] font-medium ${COR[BADGE[k] ?? "well"]}`}>
    {(k === "publicando" || k === "na_fila") && <span className="cb-ping relative size-1.5 rounded-full bg-current" />}{children ?? TXT[k] ?? k}</span>;
}

export function BarsH({ rows, fmt = "compact" }: { rows: { label: string; value: number; href?: string }[]; fmt?: Fmt }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="grid gap-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,170px)_1fr_auto] items-center gap-3 text-[13.5px] max-sm:grid-cols-[minmax(0,110px)_1fr_auto]">
          {r.href ? <a href={r.href} className="truncate hover:underline" title={r.label}>{r.label}</a> : <span className="truncate" title={r.label}>{r.label}</span>}
          <span className="h-[8px] overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[var(--chart)]" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }} /></span>
          <span className="cb-num w-[62px] text-right">{FMT[fmt](r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

export function AreaChart({ points, height = 240, name = "Instalações" }: { points: { x: string; y: number }[]; height?: number; name?: string; fmt?: Fmt }) {
  const tip = useRef<TipApi | null>(null) as TipRef;
  if (points.length < 2) return <Empty title="Ainda sem histórico">O gráfico aparece depois de dois dias de leitura.</Empty>;
  return <div className="flex" style={{ height }}><RevenueChart series={points.map((p) => ({ label: p.x, value: p.y }))} name={name} prefix="" colors={["var(--chart)", "var(--chart)"]} mono={MONO} tip={tip} /><Tooltip api={tip} mono={MONO} /></div>;
}

export function Heatmap({ rows, cols, data, unit }: { rows: string[]; cols: string[]; data: number[][]; unit: string }) {
  const max = Math.max(1, ...data.flat());
  const [hot, setHot] = useState<[number, number] | null>(null);
  const lvl = (v: number) => (v === 0 ? 0 : Math.min(4, 1 + Math.floor((v / max) * 3.999)));
  return (
    <div>
      <div className="grid items-center gap-[4px]" style={{ gridTemplateColumns: `36px repeat(${cols.length}, minmax(0,1fr))` }} onPointerLeave={() => setHot(null)}>
        <span />{cols.map((c, i) => <span key={i} className="cb-faint text-center text-[10.5px]">{c}</span>)}
        {rows.map((r, ri) => (
          <div key={r} className="contents"><span className="text-[11.5px] text-muted-foreground">{r}</span>
            {cols.map((_, ci) => { const v = data[ri]?.[ci] ?? 0; return <span key={ci} onPointerEnter={() => setHot([ri, ci])} className={`h-[22px] rounded-[6px] ${hot?.[0] === ri && hot?.[1] === ci ? "ring-2 ring-foreground" : ""}`} style={{ background: `var(--cb-heat-${lvl(v)})` }} />; })}
          </div>
        ))}
      </div>
      <p className="mt-3 flex min-h-5 items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <span>{hot ? <><b className="text-foreground">{rows[hot[0]]}, {cols[hot[1]]}</b>: {nf(data[hot[0]]?.[hot[1]] ?? 0)} {unit}</> : "Passe o mouse para ver cada quadro"}</span>
        <span className="flex items-center gap-1">menos {[0, 1, 2, 3, 4].map((l) => <i key={l} className="size-2.5 rounded-[3px]" style={{ background: `var(--cb-heat-${l})` }} />)} mais</span>
      </p>
    </div>
  );
}
export function Score({ v }: { v: number }) {
  const c = v >= 85 ? "var(--cb-up)" : v >= 60 ? "var(--cb-warn)" : "var(--cb-down)";
  return <span className="inline-flex items-center gap-2"><span className="h-[6px] w-[64px] overflow-hidden rounded-full bg-muted"><i className="block h-full rounded-full" style={{ width: `${v}%`, background: c }} /></span><span className="cb-num text-[13px]" style={{ color: c }}>{v}</span></span>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="cb-hatch grid w-full place-items-center rounded-[18px] px-6 py-10 text-center"><div><p className="text-[14.5px] font-medium">{title}</p>{children && <div className="mt-1.5 text-[13px] text-muted-foreground">{children}</div>}</div></div>;
}
