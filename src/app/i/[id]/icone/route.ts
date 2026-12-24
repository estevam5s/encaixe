import { readIcon } from "@/lib/store";
import { parseId } from "@/lib/catalog";
import { one } from "@/lib/db";

function sniff(b: Buffer) {
  if (b[0] === 0x89 && b[1] === 0x50) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  return null; // SVG de ícone não é servido: evita script embutido
}
const HUES = [12, 28, 160, 200, 220, 262, 330];

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = parseId((await params).id);
  if (!p) return new Response("não encontrado", { status: 404 });
  const id = `${p[0]}.${p[1]}`;
  const img = await readIcon(id);
  const type = img ? sniff(img) : null;
  if (img && type) return new Response(new Uint8Array(img), { headers: { "content-type": type, "cache-control": "public, max-age=3600, stale-while-revalidate=86400" } });
  // sem ícone: um quadrado com as iniciais
  const e = await one<{ display_name: string }>("select display_name from extensions where lower(publisher)=lower($1) and name=$2", p);
  const name = e?.display_name ?? p[1];
  const ini = name.replace(/[^A-Za-zÀ-ÿ0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "E";
  const h = HUES[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="hsl(${h} 45% 22%)"/><text x="64" y="80" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="46" font-weight="700" fill="hsl(${h} 80% 86%)">${ini}</text></svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=600", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'" } });
}
