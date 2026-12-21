"use client";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView } from "motion/react";
import { ArrowUp, Info } from "lucide-react";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const fmtNum = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const fmtCompact = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} mi` : n >= 1e4 ? `${Math.round(n / 1e3)} mil` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(".", ",")} mil` : fmtNum(n));
export type Fmt = "num" | "compact" | "nota" | "pct";
const FMT: Record<Fmt, (n: number) => string> = { num: fmtNum, compact: fmtCompact, nota: (n) => n.toFixed(1).replace(".", ","), pct: (n) => `${Math.round(n)}%` };

/** Cartão que entra em ordem de leitura: sobe, um toque de escala e assenta. */
export function Land({ i = 0, className = "", children, label }: { i?: number; className?: string; children: ReactNode; label?: string }) {
  return (
    <motion.section aria-label={label} className={className} initial={{ opacity: 0, y: 26, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.9, ease: EXPO, delay: 0.05 + i * 0.07 }}>
      {children}
    </motion.section>
  );
}

export function Count({ value, fmt = "num", duration = 1.2, delay = 0.3 }: { value: number; fmt?: Fmt; duration?: number; delay?: number }) {
  const format = FMT[fmt];
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const c = animate(0, value, { duration, delay, ease: EXPO, onUpdate: (v) => { el.textContent = format(v); } });
    return () => c.stop();
  }, [value, format, duration, delay]);
  return <span ref={ref} className="tabular-nums">{format(0)}</span>;
}

export function InfoDot({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex">
      <Info size={13} className="opacity-60" aria-hidden="true" />
      <span role="tooltip" className="cb-tip pointer-events-none absolute left-1/2 top-[calc(100%+8px)] z-30 w-[220px] -translate-x-1/2 rounded-[12px] px-3 py-2 text-[12px] font-medium leading-snug opacity-0 transition-opacity group-hover:opacity-100">{text}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}

export function Delta({ v, suffix = "" }: { v: number | null; suffix?: string }) {
  if (v == null || !isFinite(v)) return <span className="cb-delta !bg-[var(--cb-well)] !text-[var(--cb-muted)]">sem histórico</span>;
  return <span className={`cb-delta ${v < 0 ? "is-down" : ""}`}><ArrowUp size={12} strokeWidth={2.6} aria-hidden="true" />{v >= 0 ? "+" : ""}{fmtNum(v)}{suffix}</span>;
}

export function KpiTile({ i, tone, label, tip, value, fmt, foot, children }: {
  i: number; tone: "sky" | "mint" | "lemon" | "coral"; label: string; tip: string; value: number; fmt?: Fmt; foot: ReactNode; children?: ReactNode;
}) {
  return (
    <motion.article className={`cb-tile cb-${tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: BACK, delay: 0.2 + i * 0.08 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: BACK } }}>
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">{label} <InfoDot text={tip} /></h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px]"><Count value={value} fmt={fmt} /></p>
          <div className="cb-faint flex flex-wrap items-center gap-1.5 text-[12.5px]">{foot}</div>
        </div>
        <div className="shrink-0 max-sm:hidden">{children}</div>
      </div>
    </motion.article>
  );
}

export function Pane({ title, tip, action, children, className = "", i = 0 }: { title?: string; tip?: string; action?: ReactNode; children: ReactNode; className?: string; i?: number }) {
  return (
    <Land i={i} className={`cb-pane p-5 max-sm:p-4 ${className}`} label={title}>
      {(title || action) && (
        <header className="mb-4 flex min-h-8 flex-wrap items-center justify-between gap-2">
          {title && <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{title} {tip && <InfoDot text={tip} />}</h2>}
          {action}
        </header>
      )}
      {children}
    </Land>
  );
}

export function PageTitle({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <motion.div className="mb-5 flex flex-wrap items-end justify-between gap-3" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EXPO }}>
      <div className="min-w-0">
        <h1 className="text-[30px] font-bold leading-tight tracking-[-0.03em] max-sm:text-[24px]">{title}</h1>
        {sub && <p className="cb-muted mt-1 text-[14px]">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{children}</div>}
    </motion.div>
  );
}

const BADGE: Record<string, string> = {
  publicada: "bg-[var(--cb-up-soft)] text-[var(--cb-up)]", rascunho: "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]", arquivada: "bg-[var(--cb-well)] text-[var(--cb-muted)]",
  na_fila: "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]", publicando: "bg-[var(--cb-sea-soft)] text-[var(--cb-sea)]", falhou: "bg-[var(--cb-down-soft)] text-[var(--cb-down)]",
  ok: "bg-[var(--cb-up-soft)] text-[var(--cb-up)]", aviso: "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]", erro: "bg-[var(--cb-down-soft)] text-[var(--cb-down)]", neutro: "bg-[var(--cb-well)] text-[var(--cb-muted)]",
};
const BADGE_TXT: Record<string, string> = { na_fila: "na fila", publicando: "publicando", publicada: "publicada", falhou: "falhou", rascunho: "rascunho", arquivada: "arquivada" };
export function Badge({ k, children }: { k: string; children?: ReactNode }) {
  return <span className={`inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-bold ${BADGE[k] ?? BADGE.neutro}`}>
    {(k === "publicando" || k === "na_fila") && <span className="relative h-1.5 w-1.5 rounded-full bg-current cb-ping" />}{children ?? BADGE_TXT[k] ?? k}</span>;
}

/* ── mini gráficos dos cartões ─────────────────────────────────── */
export function Spark({ values, w = 96, h = 40 }: { values: number[]; w?: number; h?: number }) {
  const id = useId();
  if (values.length < 2) return <svg width={w} height={h} aria-hidden="true"><line x1="0" y1={h - 4} x2={w} y2={h - 4} stroke="currentColor" strokeOpacity=".3" strokeDasharray="3 4" /></svg>;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 4 - ((v - min) / span) * (h - 10)] as const);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".28" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      <motion.path d={`${d}L${w} ${h}L0 ${h}Z`} fill={`url(#${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.8 }} />
      <motion.path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: EXPO, delay: 0.35 }} />
    </svg>
  );
}

export function MiniRing({ share, size = 44 }: { share: number; size?: number }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity=".16" strokeWidth="6" />
      <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray={c}
        initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, share))) }} transition={{ duration: 1.3, ease: EXPO, delay: 0.4 }} />
    </svg>
  );
}

export function MiniBars({ values, h = 40 }: { values: number[]; h?: number }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-[4px]" style={{ height: h }} aria-hidden="true">
      {values.map((v, i) => (
        <motion.span key={i} className="w-[7px] rounded-full bg-current" style={{ opacity: v ? 0.85 : 0.18 }} initial={{ height: 3 }} animate={{ height: Math.max(3, (v / max) * h) }} transition={{ duration: 0.9, ease: EXPO, delay: 0.4 + i * 0.03 }} />
      ))}
    </div>
  );
}

/* ── medidor (gauge) de 0 a 100 ─────────────────────────────────── */
export function Gauge({ score, label }: { score: number; label: string }) {
  const R = 84, C = Math.PI * R;
  return (
    <div className="relative mx-auto w-full max-w-[260px]">
      <svg viewBox="0 0 200 116" className="w-full" aria-hidden="true">
        <path d="M16 104A84 84 0 0 1 184 104" fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="16" strokeLinecap="round" />
        <motion.path d="M16 104A84 84 0 0 1 184 104" fill="none" stroke="var(--cb-oc-1)" strokeWidth="16" strokeLinecap="round" strokeDasharray={C}
          initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - score / 100) }} transition={{ duration: 1.6, ease: EXPO, delay: 0.3 }} />
        {Array.from({ length: 11 }, (_, i) => {
          const a = Math.PI - (i / 10) * Math.PI;
          return <line key={i} x1={100 + Math.cos(a) * 64} y1={104 - Math.sin(a) * 64} x2={100 + Math.cos(a) * 58} y2={104 - Math.sin(a) * 58} stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />;
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="text-[38px] font-semibold leading-none tracking-[-0.03em]"><Count value={score} /></p>
        <p className="cb-muted mt-1 text-[12.5px]">{label}</p>
      </div>
    </div>
  );
}

/* ── barras horizontais com valor ───────────────────────────────── */
export function BarsH({ rows, fmt = "compact" }: { rows: { label: string; value: number; href?: string; sub?: string }[]; fmt?: Fmt }) {
  const format = FMT[fmt];
  const max = Math.max(1, ...rows.map((r) => r.value));
  const ref = useRef<HTMLUListElement>(null);
  const seen = useInView(ref, { once: true });
  return (
    <ul ref={ref} className="grid gap-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,150px)_1fr_auto] items-center gap-3 text-[13px] max-sm:grid-cols-[minmax(0,110px)_1fr_auto]">
          {r.href ? <a href={r.href} className="truncate font-semibold hover:underline" title={r.label}>{r.label}</a> : <span className="truncate font-semibold" title={r.label}>{r.label}</span>}
          <span className="cb-well relative h-[22px] overflow-hidden rounded-full">
            <motion.span className="cb-lens absolute inset-y-0 left-0 rounded-full" initial={{ width: 0 }} animate={{ width: seen ? `${Math.max(2, (r.value / max) * 100)}%` : 0 }} transition={{ duration: 1.1, ease: EXPO, delay: 0.1 + i * 0.05 }} />
          </span>
          <span className="w-[62px] text-right font-semibold tabular-nums">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/* ── área com lente que acompanha o ponteiro ───────────────────── */
export function AreaChart({ points, height = 240, fmt = "num", empty = "Ainda sem histórico. O gráfico enche a cada leitura do Marketplace." }: { points: { x: string; y: number }[]; height?: number; fmt?: Fmt; empty?: string }) {
  const format = FMT[fmt];
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [hot, setHot] = useState<number | null>(null);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setW(Math.max(200, e.contentRect.width)));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const g = useMemo(() => {
    if (points.length === 0) return null;
    const pad = { l: 8, r: 8, t: 14, b: 26 };
    const ys = points.map((p) => p.y);
    let min = Math.min(...ys), max = Math.max(...ys);
    if (min === max) { min = min * 0.98; max = max * 1.02 + 1; }
    const span = max - min;
    const X = (i: number) => pad.l + (points.length === 1 ? (w - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (w - pad.l - pad.r));
    const Y = (v: number) => pad.t + (1 - (v - min) / span) * (height - pad.t - pad.b);
    const d = points.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join("");
    return { X, Y, d, area: `${d}L${X(points.length - 1)} ${height - pad.b}L${X(0)} ${height - pad.b}Z`, pad, min, max };
  }, [points, w, height]);
  if (!g) return <div className="cb-hatch grid place-items-center rounded-[16px] text-center text-[13px]" style={{ height }}><p className="cb-muted max-w-[300px] px-4">{empty}</p></div>;
  const ticks = points.length <= 8 ? points.map((_, i) => i) : [0, Math.floor(points.length / 3), Math.floor((2 * points.length) / 3), points.length - 1];
  return (
    <div ref={wrap} className="relative w-full" onPointerLeave={() => setHot(null)}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const x = e.clientX - r.left; const n = points.length; const i = n === 1 ? 0 : Math.round(((x - g.pad.l) / (w - g.pad.l - g.pad.r)) * (n - 1)); setHot(Math.max(0, Math.min(n - 1, i))); }}>
      <svg width={w} height={height} className="block" role="img" aria-label={`Série de ${points[0].x} a ${points[points.length - 1].x}: de ${format(points[0].y)} para ${format(points[points.length - 1].y)}`}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--cb-primary)" stopOpacity=".26" /><stop offset="1" stopColor="var(--cb-primary)" stopOpacity="0" /></linearGradient></defs>
        {[0, 0.5, 1].map((t) => <line key={t} x1={g.pad.l} x2={w - g.pad.r} y1={g.pad.t + t * (height - g.pad.t - g.pad.b)} y2={g.pad.t + t * (height - g.pad.t - g.pad.b)} stroke="var(--cb-line)" strokeDasharray="3 5" />)}
        <motion.path d={g.area} fill={`url(#${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 0.5 }} />
        <motion.path d={g.d} fill="none" stroke="var(--cb-primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: EXPO }} />
        {points.length === 1 && <circle cx={g.X(0)} cy={g.Y(points[0].y)} r="5" fill="var(--cb-primary)" />}
        {ticks.map((i) => <text key={i} x={g.X(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} className="fill-[var(--cb-faint)] text-[11px]">{points[i].x}</text>)}
        {hot != null && <>
          <line x1={g.X(hot)} x2={g.X(hot)} y1={g.pad.t} y2={height - g.pad.b} stroke="var(--cb-line-2)" />
          <circle cx={g.X(hot)} cy={g.Y(points[hot].y)} r="5" fill="var(--cb-float)" stroke="var(--cb-primary)" strokeWidth="2.5" />
        </>}
      </svg>
      {hot != null && (
        <div className="cb-tip pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-[10px] px-2.5 py-1.5 text-[12px] font-semibold" style={{ left: Math.min(w - 60, Math.max(60, g.X(hot))) }}>
          {points[hot].x}: {format(points[hot].y)}
        </div>
      )}
    </div>
  );
}

/* ── rosca ──────────────────────────────────────────────────────── */
const DONUT = ["var(--cb-c1)", "var(--cb-c3)", "var(--cb-c4)", "var(--cb-c5)", "var(--cb-c2)", "var(--cb-sea)", "var(--cb-warn)"];
export function Donut({ parts, center }: { parts: { label: string; value: number }[]; center: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const [hot, setHot] = useState<number | null>(null);
  const R = 62, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_150px] items-center gap-5 max-sm:grid-cols-1">
      <ul className="grid gap-1.5 text-[13px]">
        {parts.map((p, i) => (
          <li key={p.label} onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(null)} className={`flex items-center justify-between gap-3 rounded-[10px] px-2 py-1 transition-colors ${hot === i ? "bg-[var(--cb-well)]" : ""}`}>
            <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: DONUT[i % DONUT.length] }} /><span className="truncate">{p.label}</span></span>
            <b className="tabular-nums">{p.value}</b>
          </li>
        ))}
      </ul>
      <div className="relative mx-auto h-[150px] w-[150px]">
        <svg viewBox="0 0 150 150" className="-rotate-90" aria-hidden="true">
          <circle cx="75" cy="75" r={R} fill="none" stroke="var(--cb-well)" strokeWidth="18" />
          {parts.map((p, i) => {
            const len = (p.value / total) * C;
            const off = acc; acc += len;
            return <motion.circle key={p.label} cx="75" cy="75" r={R} fill="none" stroke={DONUT[i % DONUT.length]} strokeWidth={hot === i ? 22 : 18}
              strokeDasharray={`${Math.max(0, len - 2)} ${C}`} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: -off }} transition={{ duration: 1.2, ease: EXPO, delay: 0.2 + i * 0.06 }}
              onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(null)} />;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="text-[24px] font-semibold leading-none">{hot == null ? total : parts[hot].value}</p><p className="cb-muted mt-1 max-w-[90px] truncate text-[11.5px]">{hot == null ? center : parts[hot].label}</p></div>
        </div>
      </div>
    </div>
  );
}

/* ── mapa de calor: linhas x colunas ───────────────────────────── */
export function Heatmap({ rows, cols, data, unit }: { rows: string[]; cols: string[]; data: number[][]; unit: string }) {
  const max = Math.max(1, ...data.flat());
  const [hot, setHot] = useState<[number, number] | null>(null);
  const lvl = (v: number) => (v === 0 ? 0 : Math.min(4, 1 + Math.floor((v / max) * 3.999)));
  return (
    <div>
      <div className="grid items-center gap-[5px]" style={{ gridTemplateColumns: `44px repeat(${cols.length}, minmax(0,1fr))` }} onPointerLeave={() => setHot(null)}>
        <span />
        {cols.map((c) => <span key={c} className="cb-faint text-center text-[10.5px] font-semibold">{c}</span>)}
        {rows.map((r, ri) => (
          <div key={r} className="contents">
            <span className="cb-muted text-[11.5px] font-semibold">{r}</span>
            {cols.map((c, ci) => {
              const v = data[ri]?.[ci] ?? 0;
              return <motion.span key={c} onPointerEnter={() => setHot([ri, ci])} className={`aspect-square rounded-[6px] ${hot?.[0] === ri && hot?.[1] === ci ? "ring-2 ring-[var(--cb-text)]" : ""}`}
                style={{ background: `var(--cb-heat-${lvl(v)})` }} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease: EXPO, delay: 0.2 + (ri * cols.length + ci) * 0.006 }}
                title={`${c}/${r}: ${v} ${unit}`} />;
            })}
          </div>
        ))}
      </div>
      <p className="cb-muted mt-3 flex min-h-5 items-center justify-between gap-2 text-[12px]">
        <span>{hot ? <><b className="text-[var(--cb-text)]">{cols[hot[1]]}/{rows[hot[0]]}</b>: {data[hot[0]][hot[1]]} {unit}</> : "Passe o mouse para ver cada mês"}</span>
        <span className="flex items-center gap-1">menos {[0, 1, 2, 3, 4].map((l) => <i key={l} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `var(--cb-heat-${l})` }} />)} mais</span>
      </p>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="cb-hatch grid place-items-center rounded-[18px] px-6 py-12 text-center">
      <div><p className="text-[15px] font-semibold">{title}</p>{children && <div className="cb-muted mt-1.5 text-[13px]">{children}</div>}</div>
    </div>
  );
}
