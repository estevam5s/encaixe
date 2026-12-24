import { currentAdmin, audit } from "@/lib/auth";
import { one } from "@/lib/db";
import { parseId } from "@/lib/catalog";
import { zipar, ler, type Origem } from "@/lib/fonte";
export const dynamic = "force-dynamic";
/** Baixa o código-fonte completo em .zip, ou um arquivo só (?f=). Só com login. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await currentAdmin();
  if (!a) return new Response("sessão expirada", { status: 401 });
  const p = parseId((await params).id), u = new URL(req.url).searchParams;
  const e = p && await one<{ publisher: string; name: string; version: string }>("select e.publisher, e.name, v.version from extensions e join versions v on v.extension_id=e.id where lower(e.publisher)=lower($1) and e.name=$2 and ($3::text is null or v.version=$3) order by (v.version=e.latest_version) desc, v.created_at desc limit 1", [p[0], p[1], u.get("v")]);
  if (!e) return new Response("não encontrado", { status: 404 });
  const id = `${e.publisher}.${e.name}`, o: Origem = u.get("o") === "pasta" ? "pasta" : "pacote", f = u.get("f");
  const d = f ? await ler(id, e.version, o, f) : await zipar(id, e.version, o);
  if (!d) return new Response("não encontrado", { status: 404 });
  if (!f) await audit(a.id, "baixar_codigo", `${id}@${e.version}`, { origem: o });
  const nome = f ? f.split("/").pop()!.replace(/[^\w.\- ]/g, "_") : `${e.name}-${e.version}-codigo.zip`;
  return new Response(new Uint8Array(d), { headers: { "content-type": f ? "application/octet-stream" : "application/zip", "content-disposition": `attachment; filename="${nome}"`, "cache-control": "no-store" } });
}
