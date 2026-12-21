import Link from "next/link";
import { PageTitle, Pane } from "@/components/painel/ui";
import { Uploader } from "@/components/painel/uploader";

export const metadata = { title: "Enviar .vsix" };

export default function Enviar() {
  return (
    <>
      <PageTitle title="Enviar .vsix" sub="O arquivo fica guardado na VPS. Depois é só publicar no Marketplace, daqui ou pelo terminal." />
      <div className="grid grid-cols-12 gap-4">
        <Pane i={1} className="col-span-12 xl:col-span-8"><Uploader /></Pane>
        <Pane i={2} className="col-span-12 xl:col-span-4" title="O que a loja confere">
          <ol className="grid list-decimal gap-2 pl-5 text-[13.5px] leading-relaxed">
            <li>É um .vsix de verdade: zip com <code>extension.vsixmanifest</code> e <code>extension/package.json</code>.</li>
            <li>O <code>package.json</code> tem <code>engines.vscode</code>, publisher EstevamSouza e versão no formato 1.2.3.</li>
            <li>A versão ainda não existe com outro conteúdo. Mesmo arquivo de novo é aceito sem mudar nada.</li>
            <li>Nome, descrição, categorias, tags, ícone, README e CHANGELOG vêm do pacote e atualizam a página na loja.</li>
          </ol>
          <div className="cb-callout mt-5 rounded-[18px] p-4 text-[13px] leading-relaxed">
            <p className="font-semibold">Prefere o terminal?</p>
            <p className="mt-1 opacity-90">Na pasta da extensão: <code className="font-mono">encaixe deploy</code>. Empacota, envia e publica.</p>
            <Link href="/painel/tokens" className="mt-2 inline-block font-semibold underline">Criar token da CLI</Link>
          </div>
        </Pane>
      </div>
    </>
  );
}
