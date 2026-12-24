import { Zip, ZipPassThrough } from "fflate";
import { currentAdmin, audit } from "@/lib/auth";
import { q } from "@/lib/db";
import { readVsixFile } from "@/lib/store";
export const dynamic = "force-dynamic";
/** Cópia de segurança: todos os .vsix guardados, num zip só, enviado aos poucos. */
export async function GET() {
  const a = await currentAdmin();
  if (!a) return new Response("sessão expirada", { status: 401 });
  const vs = await q<{ id: string; version: string }>("select e.publisher||'.'||e.name id, v.version from versions v join extensions e on e.id=v.extension_id order by 1, v.created_at");
  await audit(a.id, "baixar_acervo", `${vs.length} pacotes`);
  let i = 0, zip: Zip;
  const stream = new ReadableStream<Uint8Array>({
    start(c) { zip = new Zip((err, d, fim) => { if (err) return c.error(err); c.enqueue(d); if (fim) c.close(); }); },
    async pull() {
      if (i > vs.length) return;
      if (i === vs.length) { i++; zip.end(); return; }
      const v = vs[i++], b = await readVsixFile(v.id, v.version);
      const f = new ZipPassThrough(`encaixe-acervo/${v.id}-${v.version}.vsix`); zip.add(f); f.push(new Uint8Array(b ?? Buffer.alloc(0)), true);
    },
  });
  return new Response(stream, { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="encaixe-acervo-${new Date().toISOString().slice(0, 10)}.zip"`, "cache-control": "no-store" } });
}
