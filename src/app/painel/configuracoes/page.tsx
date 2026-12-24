import { statfs } from "node:fs/promises";
import { q, one } from "@/lib/db";
import { patConfigured } from "@/lib/publisher";
import { DATA_DIR } from "@/lib/store";
import { bytes, dateTime } from "@/lib/format";
import { PageTitle, Pane, Badge } from "@/components/painel/ui";
import { SyncButton, VerifyPat } from "@/components/painel/forms";
import { Appearance } from "@/components/painel/appearance";

export const metadata = { title: "Configurações" };

export default async function Config() {
  const [store, runs] = await Promise.all([
    one<{ n: number; total: string }>("select count(*)::int n, coalesce(sum(size_bytes),0) total from versions"),
    q<{ trigger: string; ok: boolean | null; message: string | null; started_at: string }>("select trigger, ok, message, started_at from sync_runs order by id desc limit 8"),
  ]);
  let disk: { free: number; size: number } | null = null;
  try { const s = await statfs(DATA_DIR); disk = { free: s.bavail * s.bsize, size: s.blocks * s.bsize }; } catch { /* sem volume */ }
  const pubs = (process.env.PUBLISHERS || "EstevamSouza").split(",").map((s) => s.trim());
  return (
    <>
      <PageTitle title="Configurações" />
      <div className="grid grid-cols-12 gap-4">
        <Pane i={1} className="col-span-12 xl:col-span-6" title="Visual Studio Marketplace">
          <dl className="mb-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[13px]">
            <dt className="cb-muted">Publisher</dt><dd className="font-semibold">{pubs.join(", ")}</dd>
            <dt className="cb-muted">Token (VSCE_PAT)</dt><dd>{patConfigured() ? <Badge k="ok">configurado no servidor</Badge> : <Badge k="erro">faltando</Badge>}</dd>
            <dt className="cb-muted">Onde fica</dt><dd>só no <code>.env</code> do servidor; nunca aparece aqui nem nos logs</dd>
            <dt className="cb-muted">Leitura automática</dt><dd>a cada {process.env.SYNC_INTERVAL_HOURS ?? 6} horas</dd>
          </dl>
          <div className="flex flex-wrap gap-3"><VerifyPat /><SyncButton /></div>
          <p className="cb-muted mt-4 text-[12.5px] leading-relaxed">Token vencido? No Azure DevOps, Personal access tokens, escopo Marketplace: Manage, organização All accessible organizations. Troque no <code>/opt/encaixe/.env</code> da VPS e recrie o contêiner.</p>
        </Pane>
        <Pane i={2} className="col-span-12 xl:col-span-6" title="Aparência"><Appearance /></Pane>
        <Pane i={3} className="col-span-12 xl:col-span-6" title="Armazenamento na VPS">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[13px]">
            <dt className="cb-muted">Pasta</dt><dd className="font-mono">/opt/encaixe/dados</dd>
            <dt className="cb-muted">Arquivos .vsix</dt><dd>{store?.n ?? 0} ({bytes(store?.total ?? 0)})</dd>
            {disk && <><dt className="cb-muted">Disco livre</dt><dd>{bytes(disk.free)} de {bytes(disk.size)}</dd></>}
            <dt className="cb-muted">Acervo do HD</dt><dd>cópia das pastas em <code>/opt/encaixe/acervo</code></dd>
          </dl>
          <a href="/painel/api/acervo" className="cb-btn mt-4">Baixar todos os .vsix (.zip)</a>
        </Pane>
        <Pane className="col-span-12" title="Exportar dados">
          <ul className="grid gap-x-8 sm:grid-cols-2">{[["extensoes", "Extensões"], ["diario", "Instalações por dia"], ["publicacoes", "Publicações"], ["auditoria", "Auditoria"]].map(([k, l]) => <li key={k} className="flex items-center justify-between gap-3 border-t border-border py-2.5 text-[13.5px]">{l}<span className="flex gap-1.5"><a className="cb-btn cb-btn-sm" href={`/painel/api/exportar?tipo=${k}`}>CSV</a><a className="cb-btn cb-btn-sm" href={`/painel/api/exportar?tipo=${k}&f=json`}>JSON</a></span></li>)}</ul>
        </Pane>
        <Pane i={4} className="col-span-12 xl:col-span-6" title="Leituras do Marketplace">
          <ul className="grid gap-1.5 text-[12.5px]">
            {runs.map((r, i) => <li key={i} className="flex items-center justify-between gap-2"><span className="min-w-0 truncate">{dateTime(r.started_at)} <span className="cb-faint">{r.trigger}</span> {r.message}</span><Badge k={r.ok ? "ok" : r.ok === false ? "erro" : "aviso"}>{r.ok ? "ok" : r.ok === false ? "falhou" : "rodando"}</Badge></li>)}
          </ul>
        </Pane>
      </div>
    </>
  );
}
