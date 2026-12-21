import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";
import { Logo } from "@/components/brand";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await currentAdmin()) redirect("/painel");
  const { next } = await searchParams;
  return (
    <div data-theme="light" data-palette="pastel" className="cb relative isolate min-h-[100dvh] overflow-hidden" style={{ fontFamily: "'Urbanist Variable','Urbanist',system-ui,sans-serif" }}>
      <div className="cb-mesh pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true"><i /><i /><i /></div>
      <div className="mx-auto flex min-h-[100dvh] max-w-[1100px] flex-col px-5 py-8">
        <Link href="/" aria-label="Voltar à loja"><Logo className="h-7 w-auto" ink="#14202a" /></Link>
        <div className="flex flex-1 items-center">
          <main className="cb-float w-full max-w-[430px] rounded-[26px] p-8 sm:p-10">
            <h1 className="text-[26px] font-bold tracking-[-0.03em]">Entrar no painel</h1>
            <p className="cb-muted mt-1.5 text-[14px]">Acesso restrito a quem publica as extensões.</p>
            <div className="mt-7"><LoginForm next={next} /></div>
          </main>
        </div>
        <p className="cb-muted text-[13px]">Não há cadastro aberto. Perdeu o acesso? A senha é redefinida direto no servidor.</p>
      </div>
    </div>
  );
}
