import { getDb } from '../db/client';
import { hubConfigFromEnv } from './hubClient';
import { getGlobalWorker, setGlobalWorker, startHubSyncWorker } from './hubWorker';

export function startHubSyncFromEnv(): void {
  if (getGlobalWorker() || process.env.HUB_SYNC_DISABLED === '1') return;
  const config = hubConfigFromEnv();
  if (!config) {
    console.warn('[tokenstats] HUB_URL is not set; Hub sync is disabled.');
    return;
  }
  const intervalMs = Number(process.env.HUB_POLL_INTERVAL_MS) || 60_000;
  setGlobalWorker(startHubSyncWorker(getDb(), config, { intervalMs }));
  console.info(`[tokenstats] Syncing from ${config.url} every ${Math.round(intervalMs / 1000)}s (plus live stream).`);
}
