import { readVsixFile } from "@/lib/store";
import { readVsixAsset } from "@/lib/vsix";
import { parseId } from "@/lib/catalog";
import { one } from "@/lib/db";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };

/** Imagens referenciadas no README, lidas de dentro do .vsix. SVG não é servido (pode ter script). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; path: string[] }> }) {
  const { id, path } = await params;
  const p = parseId(id);
  const rel = path.map(decodeURIComponent).join("/");
  const ext = rel.split(".").pop()?.toLowerCase() ?? "";
  if (!p || !TYPES[ext] || rel.includes("..")) return new Response("não encontrado", { status: 404 });
  const e = await one<{ latest_version: string }>("select latest_version from extensions where lower(publisher)=lower($1) and name=$2 and visible", p);
  if (!e?.latest_version) return new Response("não encontrado", { status: 404 });
  const buf = await readVsixFile(`${p[0]}.${p[1]}`, e.latest_version);
  const f = buf ? readVsixAsset(buf, rel) : null;
  if (!f) return new Response("não encontrado", { status: 404 });
  return new Response(new Uint8Array(f), { headers: { "content-type": TYPES[ext], "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
}
