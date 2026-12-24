import { readFile } from "node:fs/promises";
import path from "node:path";
import { currentAdmin } from "@/lib/auth";
import { tokenFromRequest } from "@/lib/apitoken";
export const dynamic = "force-dynamic";
const TIPO: Record<string, string> = { "encaixe.mjs": "text/javascript; charset=utf-8", "instalar.sh": "text/x-shellscript; charset=utf-8" };
/** Arquivos da CLI: só com login no painel ou com um token da loja. Para o resto do mundo, não existem. */
export async function GET(req: Request, { params }: { params: Promise<{ arquivo: string }> }) {
  const { arquivo } = await params;
  if (!Object.hasOwn(TIPO, arquivo) || !((await tokenFromRequest(req, "ler")) || (await currentAdmin()))) return new Response("não encontrado\n", { status: 404 });
  return new Response(new Uint8Array(await readFile(path.join(process.cwd(), "cli", arquivo))), { headers: { "content-type": TIPO[arquivo], "cache-control": "no-store" } });
}
