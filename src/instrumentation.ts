export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.DATABASE_URL) return;
  const { migrate, one } = await import("./lib/db");
  try { await migrate(); } catch (e) { console.error("[encaixe] migração falhou", e); return; }
  await (await import("./lib/pat")).carregarPat().catch((e) => console.error("[encaixe] token", e));
  const { startWorker } = await import("./lib/publisher");
  await startWorker().catch((e) => console.error("[encaixe] fila", e));
  const hours = Number(process.env.SYNC_INTERVAL_HOURS ?? 6);
  if (hours <= 0) return;
  const { syncMarketplace } = await import("./lib/marketplace");
  setTimeout(async () => {
    try {
      const r = await one<{ stale: boolean }>("select coalesce(max(started_at) < now() - make_interval(hours => $1), true) stale from sync_runs where ok", [hours]);
      if (r?.stale) console.log("[encaixe]", (await syncMarketplace("inicio")).message);
    } catch (e) { console.error("[encaixe] leitura inicial", e); }
  }, 15_000).unref();
  setInterval(() => { syncMarketplace("agendada").then((r) => console.log("[encaixe]", r.message)).catch(() => {}); }, hours * 3600_000).unref();
}
