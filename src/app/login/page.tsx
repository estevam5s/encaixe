import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_ETAPA, currentAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { estado, lerEtapa, metodosAceitos, type Tipo } from "@/lib/seguranca";
import { EntrarSemSenha, SegundaEtapa } from "@/components/seguranca/entrar";
import { ArrowLeft, Download } from "lucide-react";
import { Arte } from "./arte";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await currentAdmin()) redirect("/painel");
  const { next } = await searchParams;
  const destino = /^\/(painel(\/|$)|publicar$|cli$)/.test(next ?? "") ? next! : "/painel";
  const etapa = await lerEtapa((await cookies()).get(COOKIE_ETAPA)?.value);
  const formas = etapa ? metodosAceitos(await estado(etapa.admin_id)) : [];
  const tipos = etapa ? [] : (await q<{ kind: Tipo }>("select distinct k.kind from webauthn_keys k left join admin_security s on s.admin_id=k.admin_id where k.kind='yubikey' or not coalesce(s.require_key,false) order by k.kind desc")).map((x) => x.kind);
  return (
    <section className="cb min-h-[100dvh] !bg-white p-3 text-black antialiased [font-synthesis:none]">
      <div className="grid min-h-[calc(100dvh-1.5rem)] grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[0.94fr_1.06fr]">
        <main className="flex min-w-0 flex-col rounded-md border border-black/20 bg-white px-6 py-8 sm:px-10 lg:px-14 lg:py-10 xl:px-20">
          <Link href="/" className="inline-flex w-fit items-center gap-2 text-[15px] font-medium text-black/60 transition-colors hover:text-black"><ArrowLeft className="size-4" /> Voltar à loja</Link>
          <div className="mx-auto flex w-full max-w-[590px] flex-1 flex-col justify-center py-10">
            <h1 className="text-3xl font-medium tracking-[-0.04em] sm:text-4xl lg:text-[42px] lg:leading-[1.05] xl:text-[50px]">{etapa ? "Falta uma etapa" : "Entrar no painel"}</h1>
            <p className="mt-3 text-lg leading-snug text-black/60 sm:text-xl lg:text-2xl">{etapa ? "A senha está certa. Agora prove que é você." : "Para quem publica as extensões"}</p>
            <div className="mt-12">{etapa ? <SegundaEtapa formas={formas} destino={destino} /> : <><LoginForm next={next} /><EntrarSemSenha tipos={tipos} destino={destino} /></>}</div>
          </div>
          <p className="mx-auto w-full max-w-[590px] text-sm leading-6 text-black/55">Não há cadastro aberto. Quem perdeu o acesso tem a senha refeita direto no servidor. Veja os <Link href="/legal/termos" className="font-medium underline underline-offset-2">termos</Link> e a <Link href="/legal/privacidade" className="font-medium underline underline-offset-2">privacidade</Link>.</p>
        </main>
        <aside className="relative hidden overflow-hidden rounded-md bg-black p-12 text-white lg:flex">
          <Arte />
          <div className="relative z-10 flex w-full flex-col justify-between">
            <p className="max-w-[620px] pt-16 text-[64px] font-medium leading-[0.98] tracking-[-0.05em] xl:text-[70px]">Envie o .vsix,<br />siga cada versão</p>
            <a href="https://code.visualstudio.com/download" target="_blank" rel="noopener" className="inline-flex h-12 w-fit max-w-full items-center gap-3 rounded-[10px] border border-white/25 px-5 text-base font-medium text-white/85 backdrop-blur-sm transition-colors hover:border-white/45 hover:text-white xl:mb-20 xl:px-6 xl:text-xl"><Download className="size-5 shrink-0" /><span className="truncate">Baixar o VS Code</span></a>
          </div>
        </aside>
      </div>
    </section>
  );
}
