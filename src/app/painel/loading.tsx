/** Esqueleto do painel: troca de tela na hora do clique. */
export default function Loading() {
  return (
    <div className="grid gap-4 motion-safe:animate-pulse" aria-busy="true" aria-label="Carregando">
      <div className="h-8 w-56 rounded-xl bg-[var(--color-muted)]" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-3xl bg-[var(--color-muted)]" />)}</div>
      <div className="h-72 rounded-3xl bg-[var(--color-muted)]" />
    </div>
  );
}
