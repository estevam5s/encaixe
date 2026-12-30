import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { Shell } from "@/components/painel/shell";
import { JanelaConfirmar } from "@/components/seguranca/confirmar";

export const metadata: Metadata = { title: { default: "Painel", template: "%s | Painel Encaixe" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const a = await requireAdmin();
  const p = await one<{ n: number }>("select count(*)::int n from publish_jobs where status in ('na_fila','publicando')");
  const exts = await q<{ id: string; nome: string }>("select publisher||'.'||name id, display_name nome from extensions where status<>'arquivada' order by coalesce(mk_installs,0) desc");
  const fixa = (await cookies()).get("enc-lateral")?.value === "fixa";
  return <Shell fixa={fixa} exts={exts} admin={{ name: a.name, email: a.email }} pending={p?.n ?? 0}>{children}<JanelaConfirmar /></Shell>;
}
