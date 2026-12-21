import { currentAdmin, audit } from "@/lib/auth";
import { ingestVsix } from "@/lib/store";
import { VsixError, MAX_VSIX } from "@/lib/vsix";
export const dynamic = "force-dynamic";

/** Upload do painel (sessão por cookie). Corpo cru: o .vsix. */
export async function POST(req: Request) {
  const a = await currentAdmin();
  if (!a) return Response.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });
  if (req.headers.get("x-encaixe") !== "1") return Response.json({ erro: "Requisição recusada." }, { status: 403 }); // barra CSRF de formulário
  if (Number(req.headers.get("content-length") || 0) > MAX_VSIX) return Response.json({ erro: "Arquivo grande demais (máximo 60 MB)." }, { status: 413 });
  const buf = new Uint8Array(await req.arrayBuffer());
  try {
    const r = await ingestVsix(buf, "painel", a.id);
    await audit(a.id, "enviar", `${r.id}@${r.version}`, { tamanho: buf.length, repetida: r.repeated });
    return Response.json({ extensao: r.id, versao: r.version, nova: r.created, repetida: r.repeated, extensionId: r.extensionId, versionId: r.versionId, nome: r.info.displayName }, { status: 201 });
  } catch (e) {
    if (e instanceof VsixError) return Response.json({ erro: e.message }, { status: 422 });
    console.error("[encaixe] upload", e);
    return Response.json({ erro: "Falha ao guardar o arquivo." }, { status: 500 });
  }
}
