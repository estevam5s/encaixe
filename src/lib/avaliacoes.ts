import "server-only";
export type Avaliacao = { id: number; nome: string; nota: number; texto: string; versao: string; quando: string; resposta: string | null };
type R = { id: number; userDisplayName: string; updatedDate: string; rating: number; text?: string; productVersion: string; isDeleted?: boolean; reply?: { replyText?: string } | null };
const cache = new Map<string, { at: number; v: Avaliacao[] }>();
/** Avaliações públicas do Marketplace, guardadas em memória por 15 minutos. */
export async function avaliacoes(publisher: string, name: string): Promise<Avaliacao[]> {
  const k = `${publisher}.${name}`, c = cache.get(k);
  if (c && Date.now() - c.at < 900_000) return c.v;
  try {
    const r = await fetch(`https://marketplace.visualstudio.com/_apis/public/gallery/publishers/${encodeURIComponent(publisher)}/extensions/${encodeURIComponent(name)}/reviews?count=100&filterOptions=1`,
      { headers: { accept: "application/json;api-version=7.1-preview.1" }, signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const v = (((await r.json()).reviews ?? []) as R[]).filter((x) => !x.isDeleted).map((x) => ({ id: x.id, nome: x.userDisplayName, nota: x.rating, texto: x.text ?? "", versao: x.productVersion, quando: x.updatedDate, resposta: x.reply?.replyText ?? null }));
    cache.set(k, { at: Date.now(), v }); return v;
  } catch { return c?.v ?? []; }
}
