"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Rocket, Check, Copy, ShieldCheck } from "lucide-react";
import { publishAction, syncAction, saveMetaAction, createTokenAction, verifyPatAction } from "@/app/painel/actions";

function Msg({ s }: { s?: { ok?: string; erro?: string } }) {
  if (!s?.ok && !s?.erro) return null;
  return <p role="status" className={`rounded-[12px] px-3 py-2 text-[13px] font-semibold ${s.erro ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]" : "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"}`}>{s.erro ?? s.ok}</p>;
}

export function SyncButton({ small = false }: { small?: boolean }) {
  const [s, act, pending] = useActionState(syncAction, undefined);
  return (
    <form action={act} className="flex flex-wrap items-center gap-2">
      <button className={`cb-btn ${small ? "cb-btn-sm" : ""}`} disabled={pending}>
        <RefreshCw size={15} className={pending ? "animate-spin" : ""} /> {pending ? "Lendo o Marketplace..." : "Ler o Marketplace agora"}
      </button>
      {!pending && <Msg s={s} />}
    </form>
  );
}

export function VerifyPat() {
  const [s, act, pending] = useActionState(verifyPatAction, undefined);
  return (
    <form action={act} className="grid gap-2">
      <button className="cb-btn w-fit" disabled={pending}>{pending ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />} Testar o token no Marketplace</button>
      <Msg s={s} />
    </form>
  );
}

/** Botão Publicar com o log ao vivo do trabalho. */
export function PublishButton({ versions, label = "Publicar no Marketplace", disabled }: { versions: { id: number; version: string; published: boolean }[]; label?: string; disabled?: string }) {
  const [s, act, pending] = useActionState(publishAction, undefined);
  const [sel, setSel] = useState(versions[0]?.id);
  const router = useRouter();
  const [job, setJob] = useState<{ status: string; log: string } | null>(null);
  const logRef = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (!s?.job) return;
    let stop = false;
    const poll = async () => {
      const r = await fetch(`/painel/api/trabalhos/${s.job}`, { cache: "no-store" });
      if (r.ok) { const j = await r.json(); if (!stop) setJob(j); if (j.status === "publicada" || j.status === "falhou") { router.refresh(); return; } }
      if (!stop) setTimeout(poll, 1800);
    };
    poll();
    return () => { stop = true; };
  }, [s?.job, router]);
  useEffect(() => { logRef.current?.scrollTo({ top: 1e6 }); }, [job?.log]);
  if (!versions.length) return <p className="cb-muted text-[13px]">Envie um .vsix para poder publicar.</p>;
  const cur = versions.find((v) => v.id === sel);
  return (
    <div className="grid gap-3">
      <form action={act} className="flex flex-wrap items-center gap-2">
        {versions.length > 1 && (
          <>
            <label htmlFor="pub-v" className="sr-only">Versão</label>
            <select id="pub-v" name="version_id" value={sel} onChange={(e) => setSel(Number(e.target.value))} className="cb-input !h-10 !w-auto !rounded-full pr-8 font-semibold">
              {versions.map((v) => <option key={v.id} value={v.id}>{v.version}{v.published ? " (já publicada)" : ""}</option>)}
            </select>
          </>
        )}
        {versions.length === 1 && <input type="hidden" name="version_id" value={versions[0].id} />}
        <button className="cb-btn cb-btn-ink" disabled={pending || !!disabled} title={disabled}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Rocket size={16} />} {label}{versions.length === 1 ? ` ${versions[0].version}` : ""}
        </button>
        {cur?.published && <span className="cb-muted text-[12.5px]">Essa versão já está no Marketplace; publicar de novo não muda nada.</span>}
        {disabled && <span className="text-[12.5px] font-semibold text-[var(--cb-down)]">{disabled}</span>}
      </form>
      <Msg s={s?.erro ? s : undefined} />
      {job && (
        <div className="cb-float overflow-hidden rounded-[16px]">
          <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-2.5 text-[12.5px] font-semibold">
            <span>Trabalho #{s?.job}</span>
            <span className={job.status === "publicada" ? "text-[var(--cb-up)]" : job.status === "falhou" ? "text-[var(--cb-down)]" : "text-[var(--cb-warn)]"}>{job.status.replace("_", " ")}</span>
          </div>
          <pre ref={logRef} className="cb-scroll max-h-[220px] overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-[12px] leading-relaxed">{job.log || "aguardando a fila..."}</pre>
        </div>
      )}
    </div>
  );
}

export function MetaForm({ e }: { e: { id: number; display_name: string; short_description: string | null; notes: string | null; tags: string[] } }) {
  const [s, act, pending] = useActionState(saveMetaAction, undefined);
  return (
    <form action={act} className="grid gap-4">
      <input type="hidden" name="id" value={e.id} />
      <div className="grid gap-1.5"><label htmlFor="m-n" className="text-[13px] font-semibold">Nome na loja</label><input id="m-n" name="display_name" defaultValue={e.display_name} className="cb-input" required maxLength={200} /></div>
      <div className="grid gap-1.5"><label htmlFor="m-d" className="text-[13px] font-semibold">Descrição curta</label><textarea id="m-d" name="short_description" defaultValue={e.short_description ?? ""} rows={3} maxLength={1000} className="cb-input !h-auto py-2.5" /></div>
      <div className="grid gap-1.5"><label htmlFor="m-t" className="text-[13px] font-semibold">Tags <span className="cb-faint font-normal">(separadas por vírgula)</span></label><input id="m-t" name="tags" defaultValue={e.tags.join(", ")} className="cb-input" /></div>
      <div className="grid gap-1.5"><label htmlFor="m-o" className="text-[13px] font-semibold">Notas internas <span className="cb-faint font-normal">(só no painel)</span></label><textarea id="m-o" name="notes" defaultValue={e.notes ?? ""} rows={3} maxLength={4000} className="cb-input !h-auto py-2.5" /></div>
      <div className="flex flex-wrap items-center gap-3"><button className="cb-btn cb-btn-ink" disabled={pending}>{pending && <Loader2 size={15} className="animate-spin" />} Salvar</button><Msg s={s} /></div>
    </form>
  );
}

export function TokenForm() {
  const [s, act, pending] = useActionState(createTokenAction, undefined);
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-4">
      <form action={act} className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <div className="grid gap-1.5"><label htmlFor="t-n" className="text-[13px] font-semibold">Nome</label><input id="t-n" name="name" placeholder="MacBook, GitHub Actions..." className="cb-input" required maxLength={80} /></div>
        <div className="grid gap-1.5"><label htmlFor="t-d" className="text-[13px] font-semibold">Validade</label>
          <select id="t-d" name="days" defaultValue="90" className="cb-input pr-8"><option value="30">30 dias</option><option value="90">90 dias</option><option value="365">1 ano</option><option value="sem">sem validade</option></select></div>
        <button className="cb-btn cb-btn-ink" disabled={pending}>{pending && <Loader2 size={15} className="animate-spin" />} Criar token</button>
      </form>
      {s?.erro && <Msg s={s} />}
      {s?.token && (
        <div className="cb-tile cb-lemon grid gap-2 p-4">
          <p className="text-[13px] font-semibold">{s.ok}</p>
          <div className="flex items-center gap-2 rounded-[12px] bg-white/70 px-3 py-2 font-mono text-[13px]">
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap">{s.token}</code>
            <button type="button" aria-label="Copiar token" onClick={() => navigator.clipboard.writeText(s.token!).then(() => setCopied(true))}>{copied ? <Check size={16} /> : <Copy size={16} />}</button>
          </div>
          <p className="text-[12.5px]">No terminal: <code className="font-mono">encaixe login</code> e cole quando pedir.</p>
        </div>
      )}
    </div>
  );
}
