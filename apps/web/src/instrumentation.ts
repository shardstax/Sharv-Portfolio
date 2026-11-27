/** Runs once when the Next.js server starts: apply database migrations and schedule the nightly blueprint refresh. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return;
  const { migrate } = await import('./server/db');
  await migrate().catch((error) => console.error('Database migration failed; requests will retry', error));
  const { scheduleBlueprintRefresh } = await import('./server/services/ai');
  scheduleBlueprintRefresh();
}
