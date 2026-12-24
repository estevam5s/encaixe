import Link from "next/link";
import { CheckCircle2, CircleDashed, TriangleAlert } from "lucide-react";
import { relatorios } from "@/lib/qualidade";
import { bytes } from "@/lib/format";
import { PageTitle, KpiTile, Score, Badge } from "@/components/painel/ui";
export const metadata = { title: "Qualidade" };

export default async function Qualidade() {
  const r = (await relatorios()).sort((a, b) => a.nota - b.nota);
  const media = Math.round(r.reduce((a, x) => a + x.nota, 0) / Math.max(1, r.length)), erros = r.flatMap((x) => x.alertas.filter((a) => a.nivel === "erro")).length;
  const falta = new Map<string, number>(); for (const x of r) for (const i of x.itens) if (!i.ok) falta.set(i.nome, (falta.get(i.nome) ?? 0) + 1);
  const top = [...falta].sort((a, b) => b[1] - a[1]);
  return (
    <>
      <PageTitle title="Qualidade" sub="Confere a página de cada extensão e abre cada pacote atrás de segredo esquecido, lixo e arquivo pesado." />
      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiTile label="Nota média" value={media} foot="de 100" />
        <KpiTile label="Prontas" value={r.filter((x) => x.nota >= 85).length} foot={`de ${r.length} com 85 ou mais`} />
        <KpiTile label="Alertas graves" value={erros} foot="segredo ou .env no pacote" />
        <KpiTile label="Arquivos conferidos" value={r.reduce((a, x) => a + x.arquivos, 0)} foot={bytes(r.reduce((a, x) => a + x.bytes, 0))} />
      </div>
      {top.length > 0 && <section className="cb-pane mb-4 p-5 sm:p-6"><h2 className="text-[17px] font-semibold tracking-[-0.02em]">O que mais falta</h2><ul className="mt-3 flex flex-wrap gap-2">{top.map(([n, c]) => <li key={n} className="rounded-[10px] bg-muted px-3 py-1.5 text-[13px]">{n} <b className="cb-num ml-1">{c}</b></li>)}</ul></section>}
      <div className="grid gap-3">
        {r.map((x) => (
          <details key={x.id} id={x.id} className="cb-pane scroll-mt-20 open:pb-5" open={x.alertas.some((a) => a.nivel === "erro")}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-5 py-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/i/${x.id}/icone`} alt="" className="size-8 object-contain" loading="lazy" />
              <span className="min-w-0 flex-1 truncate font-medium">{x.nome} <span className="cb-faint text-[12.5px]">{x.itens.filter((i) => !i.ok).length} pontos a melhorar</span></span>
              {x.alertas.length > 0 && <Badge k={x.alertas.some((a) => a.nivel === "erro") ? "erro" : "aviso"}>{x.alertas.length} {x.alertas.length === 1 ? "alerta" : "alertas"} no pacote</Badge>}<Score v={x.nota} />
            </summary>
            <div className="grid gap-x-8 gap-y-1 border-t border-border px-5 pt-4 md:grid-cols-2">
              {x.itens.map((i) => <div key={i.nome} className="flex gap-2.5 py-1.5 text-[13.5px]">{i.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--cb-up)]" /> : <CircleDashed size={16} className="mt-0.5 shrink-0 text-[var(--cb-warn)]" />}<span>{i.nome}{!i.ok && <span className="block text-[12.5px] text-muted-foreground">{i.dica}</span>}</span></div>)}
              {x.alertas.map((a, k) => <div key={k} className="flex gap-2.5 py-1.5 text-[13.5px]"><TriangleAlert size={16} className={`mt-0.5 shrink-0 ${a.nivel === "erro" ? "text-[var(--cb-down)]" : "text-[var(--cb-warn)]"}`} /><span className="min-w-0">{a.texto}{a.arquivo && <Link className="block truncate text-[12.5px] text-muted-foreground underline" href={`/painel/extensoes/${x.id}/codigo?o=pacote&f=${encodeURIComponent(a.arquivo)}`}>{a.arquivo}</Link>}</span></div>)}
            </div>
            <div className="mt-3 flex gap-2 px-5"><Link href={`/painel/extensoes/${x.id}`} className="cb-btn cb-btn-sm">Abrir extensão</Link><Link href={`/painel/extensoes/${x.id}/codigo?o=pacote&f=package.json`} className="cb-btn cb-btn-sm">Editar package.json</Link></div>
          </details>
        ))}
      </div>
    </>
  );
}
