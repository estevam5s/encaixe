"use client";
import { useActionState, useState } from "react";
import { Check, Copy, Eye, EyeOff, Loader2, Save, Undo2 } from "lucide-react";
import { contaAction, trocarPatAction, voltarPatAction } from "@/app/painel/actions";
import { comConfirmacao } from "@/components/seguranca/confirmar";

type E = Parameters<typeof trocarPatAction>[0];
const Msg = ({ s }: { s: E }) => (s?.ok || s?.erro ? <p role="status" className={`rounded-[12px] px-3 py-2 text-[13px] font-medium ${s.erro ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]" : "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"}`}>{s.erro ?? s.ok}</p> : null);

export function ContaForm({ email, organizacao, observacao }: { email: string; organizacao: string; observacao: string }) {
  const [s, act, indo] = useActionState(contaAction, undefined);
  return (
    <form action={act} className="grid gap-3">
      <div className="grid gap-1.5"><label htmlFor="c-e" className="text-[13px] font-medium">E-mail da conta Microsoft</label><input id="c-e" name="email" type="email" defaultValue={email} autoComplete="off" placeholder="a conta que é dona do publicador" className="cb-input" maxLength={160} /></div>
      <div className="grid gap-1.5"><label htmlFor="c-o" className="text-[13px] font-medium">Organização no Azure DevOps</label><span className="flex items-center gap-1.5"><span className="cb-faint shrink-0 font-mono text-[12.5px]">dev.azure.com/</span><input id="c-o" name="organizacao" defaultValue={organizacao} autoComplete="off" className="cb-input min-w-0 flex-1 font-mono" maxLength={80} /></span></div>
      <div className="grid gap-1.5"><label htmlFor="c-n" className="text-[13px] font-medium">Anotação <span className="cb-faint font-normal">(onde está a senha, quem tem acesso; nunca a senha)</span></label><input id="c-n" name="observacao" defaultValue={observacao} className="cb-input" maxLength={500} /></div>
      <button className="cb-btn w-fit" disabled={indo}>{indo ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Guardar conta</button>
      <Msg s={s} />
    </form>
  );
}

export function TrocarToken({ doPainel }: { doPainel: boolean }) {
  const [s, act, indo] = useActionState((x: E, fd: FormData) => comConfirmacao(() => trocarPatAction(x, fd)), undefined);
  const [v, volta, voltando] = useActionState(() => comConfirmacao(() => voltarPatAction()), undefined);
  const [ver, setVer] = useState(false);
  return (
    <div className="grid gap-3">
      <form action={act} className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5 sm:col-span-2"><label htmlFor="p-t" className="text-[13px] font-medium">Token novo</label>
          <span className="relative"><input id="p-t" name="token" type={ver ? "text" : "password"} required autoComplete="off" spellCheck={false} placeholder="Cole o que o Azure DevOps mostrou" className="cb-input w-full !pr-11 font-mono" maxLength={200} />
            <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder o token" : "Mostrar o token"} className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center text-muted-foreground">{ver ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></div>
        <div className="grid gap-1.5"><label htmlFor="p-o" className="text-[13px] font-medium">Vale para</label><select id="p-o" name="tipo" defaultValue="uma" className="cb-input pr-8"><option value="uma">só a minha organização</option><option value="todas">todas as organizações</option></select></div>
        <div className="grid gap-1.5"><label htmlFor="p-v" className="text-[13px] font-medium">Vence em</label><input id="p-v" name="vence" type="date" required className="cb-input" /></div>
        <button className="cb-btn cb-btn-ink w-fit sm:col-span-2" disabled={indo}>{indo && <Loader2 size={15} className="animate-spin" />} {indo ? "Testando no Marketplace..." : "Testar e guardar"}</button>
      </form>
      <Msg s={s} />
      {doPainel && <form action={volta} className="border-t border-border pt-3"><button className="cb-btn cb-btn-sm" disabled={voltando}><Undo2 size={14} /> Apagar este e voltar ao do servidor</button></form>}
      <Msg s={v} />
    </div>
  );
}

export function Copiar({ texto, rotulo = "Copiar" }: { texto: string; rotulo?: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className="cb-btn cb-btn-sm" onClick={() => navigator.clipboard.writeText(texto).then(() => { setOk(true); setTimeout(() => setOk(false), 1600); })}>{ok ? <Check size={14} /> : <Copy size={14} />} {ok ? "Copiado" : rotulo}</button>;
}
