/*
 * token-monitor(`src/electron/renderer/modelAliases.js`)의 모델 별칭 규칙을 그대로 옮긴 것.
 * Hub에 공유된 `modelAliases` 설정을 같은 방식으로 해석해야 token-monitor와 같은 이름으로 합쳐진다.
 */

export const MODEL_ALIAS_GROUPING_MODES = ['off', 'duplicates', 'prefix'] as const;
export type ModelAliasGrouping = (typeof MODEL_ALIAS_GROUPING_MODES)[number];
export type ModelAliasResolver = (model: string) => string;

const MAX_ALIASES = 4096;
const MAX_DISCOVERED_MODELS = 16384;
const MAX_MODEL_ID_LENGTH = 256;

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function matchKey(model: unknown): string {
  return text(model)
    .toLowerCase()
    .replace(/[._\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function modelLeaf(model: string): string {
  const raw = text(model);
  if (!raw) return '';
  return raw.split('/').filter(Boolean).at(-1) || raw;
}

function modelIdentityKey(model: string): string {
  return matchKey(modelLeaf(model));
}

function validPair(alias: string, canonical: string): boolean {
  return Boolean(alias && canonical)
    && alias.length <= MAX_MODEL_ID_LENGTH
    && canonical.length <= MAX_MODEL_ID_LENGTH
    && matchKey(alias) !== matchKey(canonical);
}

export function normalizeModelAliasGrouping(value: unknown): ModelAliasGrouping {
  const mode = text(value).toLowerCase();
  return (MODEL_ALIAS_GROUPING_MODES as readonly string[]).includes(mode) ? (mode as ModelAliasGrouping) : 'off';
}

export function normalizeModelAliases(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const entries: [string, string][] = [];
  const seen = new Set<string>();
  for (const [source, target] of Object.entries(value as Record<string, unknown>)) {
    if (typeof target !== 'string') continue;
    const alias = source.trim();
    const canonical = target.trim();
    const aliasKey = matchKey(alias);
    if (!validPair(alias, canonical) || seen.has(aliasKey)) continue;
    seen.add(aliasKey);
    entries.push([alias, canonical]);
    if (entries.length === MAX_ALIASES) break;
  }
  return Object.fromEntries(entries);
}

function discoveredModelIds(modelIds: Iterable<unknown>): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const value of modelIds) {
    const model = text(value);
    if (!model || model.length > MAX_MODEL_ID_LENGTH || seen.has(model)) continue;
    seen.add(model);
    result.push(model);
    if (result.length === MAX_DISCOVERED_MODELS) break;
  }
  return result;
}

function compareCanonicalCandidates(left: string, right: string, identity: string): number {
  const rank = (model: string): (number | string)[] => {
    const leaf = modelLeaf(model);
    return [
      modelIdentityKey(model) === identity ? 0 : 1,
      model === leaf ? 0 : 1,
      leaf === leaf.toLowerCase() ? 0 : 1,
      /[._\s]/.test(leaf) ? 1 : 0,
      leaf.length,
      leaf.toLowerCase(),
      leaf
    ];
  };
  const a = rank(left);
  const b = rank(right);
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] < b[index]) return -1;
    if (a[index] > b[index]) return 1;
  }
  return 0;
}

/**
 * 'duplicates'는 함께 존재하는 같은 모델의 다른 표기(`claude opus 5.5` / `claude-opus-5-5`)만 합친다.
 * 'prefix'는 단독으로 있는 `<provider>/<model>`도 짧은 이름으로 바꾼다.
 */
export function inferModelAliases(modelIds: Iterable<unknown>, grouping: unknown): Record<string, string> {
  const mode = normalizeModelAliasGrouping(grouping);
  if (mode === 'off') return {};
  const models = discoveredModelIds(modelIds);
  if (models.length < (mode === 'prefix' ? 1 : 2)) return {};

  const groups = new Map<string, string[]>();
  for (const model of models) {
    const key = modelIdentityKey(model);
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push(model);
    groups.set(key, group);
  }

  const aliases: [string, string][] = [];
  for (const [identity, group] of groups) {
    if (mode !== 'prefix' && group.length < 2) continue;
    const canonical = modelLeaf([...group].sort((a, b) => compareCanonicalCandidates(a, b, identity))[0]);
    for (const model of group) {
      if (model === canonical) continue;
      aliases.push([model, canonical]);
      if (aliases.length === MAX_ALIASES) return Object.fromEntries(aliases);
    }
  }
  return Object.fromEntries(aliases);
}

/** 직접 지정한 별칭을 우선하고, 없으면 추론된 별칭(그 결과에 다시 직접 별칭)을 적용한다. */
export function createModelAliasResolver(
  value: unknown,
  modelIds: Iterable<unknown> = [],
  grouping: unknown = 'duplicates'
): ModelAliasResolver {
  const explicit = new Map(
    Object.entries(normalizeModelAliases(value)).map(([alias, canonical]) => [matchKey(alias), canonical])
  );
  const automatic = new Map(
    Object.entries(inferModelAliases(modelIds, grouping)).map(([alias, canonical]) => [matchKey(alias), canonical])
  );
  return (model) => {
    if (typeof model !== 'string') return model;
    const direct = explicit.get(matchKey(model));
    if (direct !== undefined) return direct;
    const inferred = automatic.get(matchKey(model));
    if (inferred === undefined) return model;
    return explicit.get(matchKey(inferred)) ?? inferred;
  };
}
