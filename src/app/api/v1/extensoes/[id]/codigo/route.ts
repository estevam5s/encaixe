import { tokenFromRequest, json, unauthorized, auditApi, podeNa, outraExtensao } from "@/lib/apitoken";
import { one } from "@/lib/db";
import { parseId } from "@/lib/catalog";
import { zipar, guardarPasta, versoesComPasta } from "@/lib/fonte";
import { VsixError, MAX_VSIX } from "@/lib/vsix";
export const dynamic = "force-dynamic";
type P = { params: Promise<{ id: string }> };
const achar = async (params: P["params"], v: string | null) => {
  const p = parseId((await params).id);
  return p && one<{ eid: number; publisher: string; name: string; version: string }>("select e.id eid, e.publisher, e.name, v.version from extensions e join versions v on v.extension_id=e.id where lower(e.publisher)=lower($1) and e.name=$2 and ($3::text is null or v.version=$3) order by (v.version=e.latest_version) desc, v.created_at desc limit 1", [p[0], p[1], v]);
};
/** Baixa o código-fonte completo: a pasta original, se foi enviada, ou o conteúdo do pacote. */
export async function GET(req: Request, { params }: P) {
  const u = await tokenFromRequest(req, "ler"); if (!u) return unauthorized();
  const s = new URL(req.url).searchParams, e = await achar(params, s.get("v"));
  if (!e) return json({ erro: "Extensão ou versão não encontrada na loja." }, 404);
  if (!podeNa(u, e.eid)) return outraExtensao();
  const id = `${e.publisher}.${e.name}`, pasta = s.get("o") !== "pacote" && (await versoesComPasta(id)).includes(e.version);
  const z = await zipar(id, e.version, pasta ? "pasta" : "pacote");
  if (!z) return json({ erro: "O arquivo desta versão não está guardado." }, 404);
  await auditApi(u, "baixar_codigo", `${id}@${e.version}`, { origem: pasta ? "pasta" : "pacote" }, req);
  return new Response(new Uint8Array(z), { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${e.name}-${e.version}-codigo.zip"`, "x-origem": pasta ? "pasta" : "pacote", "cache-control": "no-store" } });
}
/** Guarda a pasta original do projeto junto de uma versão. */
export async function POST(req: Request, { params }: P) {
  const u = await tokenFromRequest(req, "enviar"); if (!u) return unauthorized();
  if (Number(req.headers.get("content-length") || 0) > MAX_VSIX) return json({ erro: "Código-fonte grande demais (máximo 60 MB)." }, 413);
  const v = new URL(req.url).searchParams.get("v"), e = v && await achar(params, v);
  if (!e) return json({ erro: `A versão ${v ?? ""} não está na loja. Envie o .vsix antes.` }, 404);
  if (!podeNa(u, e.eid)) return outraExtensao();
  const id = `${e.publisher}.${e.name}`;
  try {
    const n = await guardarPasta(id, e.version, new Uint8Array(await req.arrayBuffer()));
    await auditApi(u, "enviar_codigo", `${id}@${e.version}`, { arquivos: n }, req);
    return json({ extensao: id, versao: e.version, arquivos: n }, 201);
  } catch (x) {
    if (x instanceof VsixError) return json({ erro: x.message }, 422);
    console.error("[encaixe] código", x); return json({ erro: "Falha ao guardar o código." }, 500);
  }
}
