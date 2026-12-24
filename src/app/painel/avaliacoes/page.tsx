import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { q } from "@/lib/db";
import { avaliacoes } from "@/lib/avaliacoes";
import { date } from "@/lib/format";
import { Stars } from "@/components/loja/card";
import { PageTitle, Pane, Empty, KpiTile, BarsH } from "@/components/painel/ui";
export const metadata = { title: "Avaliações" };

export default async function Avaliacoes() {
  const es = await q<{ publisher: string; name: string; display_name: string; mk_rating: string | null; mk_rating_count: number | null }>("select publisher, name, display_name, mk_rating, mk_rating_count from extensions where mk_id is not null and status<>'arquivada' order by coalesce(mk_rating_count,0) desc, mk_installs desc");
  const com = es.filter((e) => (e.mk_rating_count ?? 0) > 0);
  const l = (await Promise.all(com.map(async (e) => (await avaliacoes(e.publisher, e.name)).map((a) => ({ ...a, e }))))).flat().sort((a, b) => +new Date(b.quando) - +new Date(a.quando));
  const n = l.length, m = n ? l.reduce((s, a) => s + a.nota, 0) / n : 0;
  return (
    <>
      <PageTitle title="Avaliações" sub="O que as pessoas escreveram no Visual Studio Marketplace. As respostas são dadas lá, com a conta do publisher." />
      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiTile label="Nota média" value={m} fmt="nota" foot={n ? "de 5" : "sem avaliações"} /><KpiTile label="Avaliações" value={n} foot={`em ${com.length} extensões`} />
        <KpiTile label="Sem resposta" value={l.filter((a) => !a.resposta).length} foot="vale agradecer" /><KpiTile label="Sem nenhuma avaliação" value={es.length - com.length} foot="extensões publicadas" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <Pane className="col-span-12 xl:col-span-8" title="Todas">
          {l.length ? <ul>{l.map((a) => { const id = `${a.e.publisher}.${a.e.name}`; return (
            <li key={`${id}${a.id}`} className="border-t border-border py-4 first:border-0 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]"><b className="font-medium">{a.nome}</b><Stars r={a.nota} /><span className="cb-faint">{date(a.quando)}, versão {a.versao}</span><Link href={`/painel/extensoes/${id}`} className="ml-auto text-muted-foreground hover:underline">{a.e.display_name}</Link></div>
              <p className="mt-1.5 whitespace-pre-line text-[14px]">{a.texto || "Deixou só a nota."}</p>
              {a.resposta ? <p className="mt-2 rounded-[14px] bg-muted p-3 text-[13px]"><b className="font-medium">Sua resposta:</b> {a.resposta}</p> : <a href={`https://marketplace.visualstudio.com/items?itemName=${id}&ssr=false#review-details`} target="_blank" rel="noopener" className="cb-btn cb-btn-sm mt-2">Responder no Marketplace <ExternalLink size={13} /></a>}
            </li>); })}</ul> : <Empty title="Nenhuma avaliação ainda" />}
        </Pane>
        <Pane className="col-span-12 xl:col-span-4" title="Por nota"><BarsH fmt="num" rows={[5, 4, 3, 2, 1].map((s) => ({ label: `${s} ${s === 1 ? "estrela" : "estrelas"}`, value: l.filter((a) => a.nota === s).length }))} /></Pane>
      </div>
    </>
  );
}
