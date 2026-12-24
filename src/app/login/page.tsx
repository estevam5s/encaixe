import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_ETAPA, currentAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { estado, lerEtapa, metodosAceitos, type Tipo } from "@/lib/seguranca";
import { EntrarSemSenha, SegundaEtapa } from "@/components/seguranca/entrar";
import { Logo } from "@/components/brand";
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
    <div className="cb min-h-[100dvh]">
      <div className="mx-auto flex min-h-[100dvh] max-w-[1160px] flex-col px-5 py-8">
        <Link href="/" aria-label="Voltar à loja"><Logo className="h-6 w-auto" ink="#0b0b0c" /></Link>
        <div className="flex flex-1 items-center">
          <main className="cb-pane w-full max-w-[430px] p-7 sm:p-9">
            <h1 className="text-[25px] font-semibold tracking-[-0.035em]">{etapa ? "Falta uma etapa" : <>Entrar no painel</>}</h1>
            <p className="mt-1.5 text-[14px] text-muted-foreground">{etapa ? "A senha está certa. Agora prove que é você." : "Acesso restrito a quem publica as extensões."}</p>
            <div className="mt-7">{etapa ? <SegundaEtapa formas={formas} destino={destino} /> : <><LoginForm next={next} /><EntrarSemSenha tipos={tipos} destino={destino} /></>}</div>
          </main>
        </div>
        <p className="text-[13px] text-muted-foreground">Não há cadastro aberto. Perdeu o acesso? A senha é redefinida direto no servidor.</p>
      </div>
    </div>
  );
}
