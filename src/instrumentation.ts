export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { startHubSyncFromEnv } = await import('./server/sync/bootstrap');
  startHubSyncFromEnv();
}
