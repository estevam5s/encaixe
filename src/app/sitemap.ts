import type { MetadataRoute } from "next";
import { listPublic } from "@/lib/catalog";
import { LEGAL, LEGAL_ISO } from "@/lib/legal";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL || "https://lojaextensoes.sysresearch.com.br";
  const items = await listPublic({ limite: 500 }).catch(() => []);
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/busca` },
    ...["/legal", ...LEGAL.map((d) => `/legal/${d.slug}`)].map((p) => ({ url: base + p, lastModified: LEGAL_ISO, changeFrequency: "yearly" as const, priority: 0.3 })),
    ...items.map((e) => ({ url: `${base}/itens/${e.publisher}.${e.name}`, lastModified: e.mk_updated_at ?? e.updated_at })),
  ];
}
