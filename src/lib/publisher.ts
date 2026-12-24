import "server-only";
import { spawn } from "node:child_process";
import { q, one } from "./db";
import { vsixFilePath } from "./store";
import { syncMarketplace } from "./marketplace";

const g = globalThis as unknown as { __encWorker?: boolean; __encBusy?: boolean };

export function patConfigured() {
  return (process.env.VSCE_PAT || "").length > 20;
}

/** Põe uma versão na fila de publicação no Marketplace. Devolve o id do trabalho. */
export async function enqueuePublish(extensionId: number, versionId: number, via: "painel" | "cli" | "github", adminId: number | null, runAt: Date | null = null) {
  const open = await one<{ id: number }>("select id from publish_jobs where version_id=$1 and status in ('na_fila','publicando')", [versionId]);
  if (open) {
    // já estava na fila: vale o horário do último pedido
    await q("update publish_jobs set run_at=$2 where id=$1 and status='na_fila'", [open.id, runAt]);
    setTimeout(() => void tick(), 50);
    return open.id;
  }
  const r = await one<{ id: number }>(
    "insert into publish_jobs (extension_id, version_id, via, requested_by, run_at) values ($1,$2,$3,$4,$5) returning id",
    [extensionId, versionId, via, adminId, runAt]);
  setTimeout(() => void tick(), 50);
  return r!.id;
}

function clean(s: string) {
  const pat = process.env.VSCE_PAT;
  let out = s.replace(/\x1b\[[0-9;]*m/g, "");
  if (pat) out = out.split(pat).join("[token]");
  return out.replace(/[A-Za-z0-9]{52,}/g, "[oculto]");
}

function runVsce(file: string): Promise<{ code: number; out: string }> {
  return new Promise((resolve) => {
    const bin = process.env.VSCE_BIN || "vsce";
    const child = spawn(/*turbopackIgnore: true*/ bin, ["publish", "--packagePath", file, "--skip-duplicate"], {
      env: { PATH: process.env.PATH, HOME: "/tmp", VSCE_PAT: process.env.VSCE_PAT ?? "", NODE_NO_WARNINGS: "1" } as unknown as NodeJS.ProcessEnv,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    const add = (b: Buffer) => { out += b.toString(); if (out.length > 40_000) out = out.slice(-40_000); };
    child.stdout.on("data", add); child.stderr.on("data", add);
    const t = setTimeout(() => child.kill("SIGKILL"), 5 * 60_000);
    child.on("error", (e) => { clearTimeout(t); resolve({ code: 127, out: `não consegui rodar o vsce: ${e.message}` }); });
    child.on("close", (code) => { clearTimeout(t); resolve({ code: code ?? 1, out }); });
  });
}

/** Processa um trabalho por vez. */
export async function tick() {
  if (g.__encBusy) return;
  g.__encBusy = true;
  try {
    for (;;) {
      const job = await one<{ id: number; extension_id: number; version_id: number; publisher: string; name: string; version: string }>(
        `update publish_jobs set status='publicando', started_at=now()
          where id = (select id from publish_jobs where status='na_fila' and (run_at is null or run_at <= now()) order by coalesce(run_at, created_at) limit 1 for update skip locked)
          returning id, extension_id, version_id,
            (select publisher from extensions where id=extension_id) publisher,
            (select name from extensions where id=extension_id) name,
            (select version from versions where id=version_id) version`);
      if (!job) break;
      const id = `${job.publisher}.${job.name}`;
      const log = (line: string) => q("update publish_jobs set log = log || $2 where id=$1", [job.id, `[${new Date().toISOString().slice(11, 19)}] ${line}\n`]);
      try {
        await log(`Publicando ${id} ${job.version} no Visual Studio Marketplace`);
        if (!patConfigured()) throw new Error("VSCE_PAT não está configurado no servidor.");
        const file = await vsixFilePath(id, job.version);
        if (!file) throw new Error("O arquivo .vsix desta versão não está no servidor.");
        const r = await runVsce(file);
        await log(clean(r.out).trim() || "(vsce sem saída)");
        if (r.code !== 0) throw new Error(`vsce terminou com código ${r.code}`);
        await q("update versions set published_at = now() where id=$1", [job.version_id]);
        await q("update extensions set status='publicada', updated_at=now() where id=$1", [job.extension_id]);
        await q("update publish_jobs set status='publicada', finished_at=now() where id=$1", [job.id]);
        await log("Pronto. O Marketplace leva alguns minutos para mostrar a versão nova.");
        setTimeout(() => void syncMarketplace("apos-publicar"), 90_000).unref?.();
      } catch (e) {
        await log(`Falhou: ${clean(e instanceof Error ? e.message : String(e))}`);
        await q("update publish_jobs set status='falhou', finished_at=now() where id=$1", [job.id]);
      }
    }
  } finally {
    g.__encBusy = false;
  }
}

/** Chamado ao iniciar: trabalhos que ficaram no meio voltam para a fila. */
export async function startWorker() {
  if (g.__encWorker) return;
  g.__encWorker = true;
  await q("update publish_jobs set status='na_fila', log = log || '[reinício] voltou para a fila\n' where status='publicando'");
  setInterval(() => void tick(), 15_000).unref();
  void tick();
}
