import { getDb } from '../db/client';
import { hubConfigFromEnv } from './hubClient';
import { getGlobalWorker, setGlobalWorker, startHubSyncWorker } from './hubWorker';

export function startHubSyncFromEnv(): void {
  if (getGlobalWorker() || process.env.HUB_SYNC_DISABLED === '1') return;
  const config = hubConfigFromEnv();
  if (!config) {
    console.warn('[tokenstats] HUB_URL이 설정되지 않아 Hub 동기화를 사용하지 않습니다.');
    return;
  }
  const intervalMs = Number(process.env.HUB_POLL_INTERVAL_MS) || 60_000;
  setGlobalWorker(startHubSyncWorker(getDb(), config, { intervalMs }));
  console.info(`[tokenstats] ${config.url}에서 ${Math.round(intervalMs / 1000)}초마다 동기화합니다 (실시간 스트림 포함).`);
}
