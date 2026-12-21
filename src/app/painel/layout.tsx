import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { one } from "@/lib/db";
import { Shell } from "@/components/painel/shell";

export const metadata: Metadata = { title: { default: "Painel", template: "%s | Painel Encaixe" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const a = await requireAdmin();
  const p = await one<{ n: number }>("select count(*)::int n from publish_jobs where status in ('na_fila','publicando')");
  return <Shell admin={{ name: a.name, email: a.email }} pending={p?.n ?? 0}>{children}</Shell>;
}
