import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { dateTime, ago } from "@/lib/format";
import { PageTitle, Pane, Badge, Empty } from "@/components/painel/ui";
import { TokenForm } from "@/components/painel/forms";
import { revokeTokenAction } from "../actions";

export const metadata = { title: "CLI e tokens" };

export default async function Tokens() {
  const a = await requireAdmin();
  const rows = await q<{ id: number; name: string; prefix: string; created_at: string; last_used_at: string | null; last_used_ip: string | null; expires_at: string | null; revoked_at: string | null; scopes: string[] }>(
    "select id, name, prefix, created_at, last_used_at, last_used_ip, expires_at, revoked_at, scopes from api_tokens where admin_id=$1 order by id desc", [a.id]);
  const now = Date.now();
  return (
    <>
      <PageTitle title="CLI e tokens" sub="Cada computador ou CI tem o seu token. Só o hash fica guardado." />
      <div className="grid grid-cols-12 gap-4">
        <Pane i={1} className="col-span-12 xl:col-span-7" title="Novo token"><TokenForm /></Pane>
        <Pane i={2} className="col-span-12 xl:col-span-5" title="Passo a passo">
          <ol className="grid list-decimal gap-3 pl-5 text-[13.5px] leading-relaxed">
            <li>Instale: <pre className="mt-1 overflow-x-auto rounded-[12px] bg-[#0f171c] p-3 font-mono text-[12px] text-[#d9e4ea]">curl -fsSL https://lojaextensoes.sysresearch.com.br/cli/instalar.sh | sh</pre></li>
            <li>Crie um token aqui ao lado e copie.</li>
            <li>Conecte: <code className="font-mono">encaixe login</code> e cole o token.</li>
            <li>Na pasta da extensão: <code className="font-mono">encaixe deploy</code></li>
          </ol>
          <Link href="/cli" className="mt-4 inline-block text-[13px] font-semibold underline">Guia completo com todos os comandos</Link>
        </Pane>
        <Pane i={3} className="col-span-12" title="Tokens">
          {rows.length ? (
            <div className="cb-scroll overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead><tr className="cb-muted border-b border-[var(--cb-line)] text-[12px]"><th className="py-2">Nome</th><th>Começa com</th><th>Criado</th><th>Último uso</th><th>Validade</th><th>Situação</th><th /></tr></thead>
                <tbody>
                  {rows.map((t) => {
                    const expired = t.expires_at && +new Date(t.expires_at) < now;
                    return (
                      <tr key={t.id} className="border-b border-[var(--cb-line)] last:border-0">
                        <td className="py-2.5 font-semibold">{t.name}</td>
                        <td className="font-mono">{t.prefix}…</td>
                        <td>{dateTime(t.created_at)}</td>
                        <td>{t.last_used_at ? <>{ago(t.last_used_at)} <span className="cb-faint">{t.last_used_ip}</span></> : <span className="cb-faint">nunca</span>}</td>
                        <td>{t.expires_at ? dateTime(t.expires_at) : "sem validade"}</td>
                        <td>{t.revoked_at ? <Badge k="neutro">revogado</Badge> : expired ? <Badge k="aviso">vencido</Badge> : <Badge k="ok">ativo</Badge>}</td>
                        <td className="text-right">{!t.revoked_at && <form action={revokeTokenAction}><input type="hidden" name="id" value={t.id} /><button className="cb-btn cb-btn-sm">Revogar</button></form>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Empty title="Nenhum token ainda">Crie um para usar a CLI.</Empty>}
        </Pane>
      </div>
    </>
  );
}
