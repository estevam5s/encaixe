"use client";
import { useActionState, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Copy, Check, Download, Pencil, Loader2, WrapText } from "lucide-react";
import { novaVersaoAction } from "@/app/painel/actions";

const RE = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|class|import|export|from|default|async|await|new|try|catch|throw|typeof|interface|type|extends|public|private|def|None|True|False|true|false|null|undefined)\b|\b(\d+(?:\.\d+)?)\b/g;
/** Realce simples (comentário, texto, palavra-chave, número), linha por linha. */
function linhas(t: string, cor: boolean): ReactNode[][] {
  const out: ReactNode[][] = [[]]; let k = 0;
  const add = (s: string, c?: string) => s.split("\n").forEach((x, i) => { if (i) out.push([]); if (x) out[out.length - 1].push(c ? <span key={k++} className={c}>{x}</span> : x); });
  if (!cor) { add(t); return out; }
  let p = 0;
  for (const m of t.matchAll(RE)) { add(t.slice(p, m.index)); add(m[0], m[1] ? "tk-c" : m[2] ? "tk-s" : m[3] ? "tk-k" : "tk-n"); p = m.index + m[0].length; }
  add(t.slice(p)); return out;
}
const proxima = (v: string) => { const [a, b, c] = v.split(".").map(Number); return `${a}.${b}.${(c || 0) + 1}`; };

export function Codigo({ id, base, path, texto, tamanho, editavel, baixar }: { id: string; base: string; path: string; texto: string; tamanho: string; editavel: boolean; baixar: string }) {
  const [ok, setOk] = useState(false), [quebra, setQuebra] = useState(false), [edita, setEdita] = useState(false);
  const [s, act, pend] = useActionState(novaVersaoAction, undefined);
  const ls = useMemo(() => linhas(texto, texto.length < 200_000 && !/\.(md|markdown|txt)$|license$/i.test(path)), [texto, path]);
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "center" }); }, []);
  return (
    <div>
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3 text-[13px]">
        <code className="min-w-0 flex-1 truncate" title={path}>{path}</code><span className="cb-faint">{ls.length} linhas, {tamanho}</span>
        <button type="button" className="cb-btn cb-btn-sm" onClick={() => setQuebra(!quebra)} aria-pressed={quebra} aria-label="Quebrar linhas"><WrapText size={13} /></button>
        <button type="button" className="cb-btn cb-btn-sm" onClick={() => navigator.clipboard.writeText(texto).then(() => { setOk(true); setTimeout(() => setOk(false), 1400); })}>{ok ? <Check size={13} /> : <Copy size={13} />} Copiar</button>
        <a className="cb-btn cb-btn-sm" href={baixar}><Download size={13} /> Arquivo</a>
        {editavel && <button type="button" className="cb-btn cb-btn-sm" onClick={() => setEdita(!edita)}><Pencil size={13} /> {edita ? "Fechar edição" : "Editar"}</button>}
      </header>
      {edita ? (
        <form action={act} className="grid gap-3 p-5">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="base" value={base} /><input type="hidden" name="path" value={path} />
          <label htmlFor="ed" className="sr-only">Conteúdo</label>
          <textarea id="ed" name="conteudo" defaultValue={texto} spellCheck={false} className="cb-code cb-scroll h-[56vh] w-full resize-y rounded-[14px] border border-border bg-background p-4 outline-none focus:border-ring" />
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="nv" className="text-[13px]">Guardar como versão</label><input id="nv" name="versao" defaultValue={proxima(base)} required pattern="\d+\.\d+\.\d+" className="cb-input cb-num !w-[110px]" />
            <button className="cb-btn cb-btn-ink" disabled={pend}>{pend && <Loader2 size={14} className="animate-spin" />} Montar pacote novo</button>
            <span className="text-[12.5px] text-muted-foreground">Só guarda na loja. Nada vai para o Marketplace até você publicar.</span>
          </div>
          {s?.erro && <p role="alert" className="text-[13px] text-[var(--cb-down)]">{s.erro}</p>}
          {s?.ok && <p role="status" className="text-[13px] text-[var(--cb-up)]">{s.ok} <Link className="underline" href={`/painel/extensoes/${id}`}>Abrir a extensão</Link></p>}
        </form>
      ) : (
        <div className="cb-scroll max-h-[76vh] overflow-auto py-3">
          <table className="cb-code w-full border-collapse"><tbody>
            {ls.slice(0, 6000).map((l, i) => <tr key={i} id={`L${i + 1}`} className="target:bg-[var(--cb-warn-soft)]"><td className="cb-faint w-[1%] select-none px-4 text-right align-top">{i + 1}</td><td className={`pr-5 ${quebra ? "whitespace-pre-wrap break-all" : "whitespace-pre"}`}>{l}</td></tr>)}
          </tbody></table>
          {ls.length > 6000 && <p className="px-5 pt-3 text-[13px] text-muted-foreground">Mostrando 6.000 de {ls.length} linhas. Baixe o arquivo para ver inteiro.</p>}
        </div>
      )}
    </div>
  );
}
