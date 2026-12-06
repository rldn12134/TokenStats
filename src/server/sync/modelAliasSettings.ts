import type { Db } from '../db/client';
import { getSyncState, setSyncState } from '../db/client';
import {
  normalizeModelAliasGrouping,
  normalizeModelAliases,
  type ModelAliasGrouping
} from '@/shared/modelAliases';

/** token-monitor가 Hub에 공유한 모델 별칭 설정 (`/api/sync/settings/modelAliases`). */
export interface ModelAliasSettings {
  revision: number;
  modelAliases: Record<string, string>;
  modelAliasGrouping: ModelAliasGrouping;
}

export const MODEL_ALIAS_SETTINGS_KEY = 'hub:modelAliases';

export function normalizeModelAliasSettings(revision: number, value: unknown): ModelAliasSettings {
  const doc = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    revision,
    modelAliases: normalizeModelAliases(doc.modelAliases),
    modelAliasGrouping: normalizeModelAliasGrouping(doc.modelAliasGrouping)
  };
}

export function getModelAliasSettings(db: Db): ModelAliasSettings | null {
  const stored = getSyncState<ModelAliasSettings>(db, MODEL_ALIAS_SETTINGS_KEY);
  return stored ? normalizeModelAliasSettings(stored.revision, stored) : null;
}

export function setModelAliasSettings(db: Db, settings: ModelAliasSettings, now?: string): void {
  setSyncState(db, MODEL_ALIAS_SETTINGS_KEY, normalizeModelAliasSettings(settings.revision, settings), now);
}
