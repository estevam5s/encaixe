import { readVsixFile } from "@/lib/store";
import { parseId } from "@/lib/catalog";
import { one } from "@/lib/db";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = parseId((await params).id);
  if (!p) return new Response("não encontrado", { status: 404 });
  const v = new URL(req.url).searchParams.get("v");
  const row = await one<{ publisher: string; name: string; version: string }>(
    `select e.publisher, e.name, ver.version from extensions e join versions ver on ver.extension_id=e.id
      where lower(e.publisher)=lower($1) and e.name=$2 and e.visible and e.status<>'arquivada' and ($3::text is null or ver.version=$3)
      order by ver.created_at desc limit 1`, [p[0], p[1], v]);
  if (!row) return new Response("versão não encontrada", { status: 404 });
  const buf = await readVsixFile(`${row.publisher}.${row.name}`, row.version);
  if (!buf) return new Response("arquivo não encontrado", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vsix",
      "content-disposition": `attachment; filename="${row.publisher}.${row.name}-${row.version}.vsix"`,
      "cache-control": "public, max-age=3600",
    },
  });
}
