import { tokenFromRequest, json, unauthorized, auditApi } from "@/lib/apitoken";
import { ingestVsix } from "@/lib/store";
import { VsixError, MAX_VSIX } from "@/lib/vsix";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const u = await tokenFromRequest(req, "enviar");
  if (!u) return unauthorized();
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_VSIX) return json({ erro: "Arquivo grande demais (máximo 60 MB)." }, 413);
  const buf = new Uint8Array(await req.arrayBuffer());
  try {
    const r = await ingestVsix(buf, u.extensionId ? "github" : "cli", u.adminId, u.extensionId);
    await auditApi(u, "enviar", `${r.id}@${r.version}`, { tamanho: buf.length, repetida: r.repeated }, req);
    return json({ extensao: r.id, versao: r.version, nova: r.created, repetida: r.repeated }, 201);
  } catch (e) {
    if (e instanceof VsixError) return json({ erro: e.message }, 422);
    console.error("[encaixe] enviar", e);
    return json({ erro: "Falha ao guardar o arquivo." }, 500);
  }
}
