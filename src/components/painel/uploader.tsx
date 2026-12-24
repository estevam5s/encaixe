"use client";
import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { UploadCloud, FileArchive, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { PublishButton } from "./forms";

type Item = {
  key: string; name: string; size: number; progress: number; state: "enviando" | "ok" | "erro";
  erro?: string; res?: { extensao: string; versao: string; nova: boolean; repetida: boolean; versionId: number; nome: string };
};

const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function Uploader({ compact = false }: { compact?: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const patch = (key: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...p } : x)));

  const send = useCallback((f: File) => {
    const key = `${f.name}-${f.size}-${Date.now()}-${Math.random()}`;
    if (!f.name.toLowerCase().endsWith(".vsix")) {
      setItems((xs) => [{ key, name: f.name, size: f.size, progress: 0, state: "erro", erro: "Só arquivos .vsix." }, ...xs]);
      return;
    }
    setItems((xs) => [{ key, name: f.name, size: f.size, progress: 0, state: "enviando" }, ...xs]);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/painel/api/enviar");
    xhr.setRequestHeader("content-type", "application/octet-stream");
    xhr.setRequestHeader("x-encaixe", "1");
    xhr.upload.onprogress = (e) => e.lengthComputable && patch(key, { progress: e.loaded / e.total });
    xhr.onload = () => {
      let d: { erro?: string } & Item["res"] = {} as never;
      try { d = JSON.parse(xhr.responseText); } catch { /* resposta não JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) { patch(key, { state: "ok", progress: 1, res: d as Item["res"] }); router.refresh(); }
      else patch(key, { state: "erro", erro: d?.erro || `HTTP ${xhr.status}` });
    };
    xhr.onerror = () => patch(key, { state: "erro", erro: "Falha de rede." });
    xhr.send(f);
  }, [router]);

  const onFiles = (fl: FileList | null) => { if (fl) Array.from(fl).forEach(send); };

  return (
    <div className="grid gap-3">
      <motion.button type="button" onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); }}
        animate={{ scale: over ? 1.01 : 1 }}
        className={`grid w-full place-items-center rounded-[20px] border-[1.5px] border-dashed text-center transition-colors ${over ? "border-[var(--cb-primary)] bg-[var(--cb-primary-soft)]" : "border-[var(--cb-line-2)] bg-[var(--cb-glass)] hover:bg-[var(--cb-glass-2)]"} ${compact ? "px-4 py-6" : "px-6 py-14"}`}>
        <div>
          <UploadCloud size={compact ? 26 : 38} className="mx-auto text-[var(--cb-primary)]" strokeWidth={1.6} />
          <p className={`mt-2 font-semibold ${compact ? "text-[14px]" : "text-[17px]"}`}>Arraste arquivos .vsix aqui ou clique para escolher</p>
          <p className="cb-muted mt-1 text-[12.5px]">Vários de uma vez. Até 60 MB cada. Só do publisher EstevamSouza.</p>
        </div>
      </motion.button>
      <input ref={input} type="file" accept=".vsix" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.div key={it.key} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="cb-float grid gap-2 rounded-[16px] px-4 py-3">
            <div className="flex items-center gap-3">
              {it.state === "enviando" ? <Loader2 size={18} className="animate-spin text-[var(--cb-primary)]" /> : it.state === "ok" ? <CheckCircle2 size={18} className="text-[var(--cb-up)]" /> : <XCircle size={18} className="text-[var(--cb-down)]" />}
              <FileArchive size={16} className="cb-faint" />
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{it.name}</span>
              <span className="cb-faint text-[12px]">{kb(it.size)}</span>
            </div>
            {it.state === "enviando" && <div className="cb-well h-1.5 overflow-hidden rounded-full"><motion.div className="h-full rounded-full bg-[var(--cb-primary)]" animate={{ width: `${Math.round(it.progress * 100)}%` }} /></div>}
            {it.state === "erro" && <p className="text-[13px] font-semibold text-[var(--cb-down)]">{it.erro}</p>}
            {it.state === "ok" && it.res && (
              <div className="grid gap-2">
                <p className="text-[13px]">
                  <Link href={`/painel/extensoes/${it.res.extensao}`} className="font-semibold underline">{it.res.nome}</Link> {it.res.versao}:{" "}
                  {it.res.repetida ? "essa versão já estava guardada (mesmo arquivo)." : it.res.nova ? "extensão nova na loja, como rascunho." : "versão nova guardada."}
                </p>
                <PublishButton versions={[{ id: it.res.versionId, version: it.res.versao, published: false }]} label="Publicar" />
              </div>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
