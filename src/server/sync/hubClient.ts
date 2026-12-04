import type {
  HubFixedRangeIndex,
  HubFixedRangeRow,
  HubProjectRow,
  HubStats,
  HubSyncSettingsDocument
} from './hubTypes';

export interface HubConfig {
  url: string;
  secret?: string;
  fetch?: typeof fetch;
}

export class HubError extends Error {
  constructor(
    message: string,
    public status?: number
  ) {
    super(message);
  }
}

export function hubConfigFromEnv(env: NodeJS.ProcessEnv = process.env): HubConfig | null {
  const url = env.HUB_URL?.trim();
  if (!url) return null;
  return { url: url.replace(/\/+$/, ''), secret: env.HUB_SECRET?.trim() || undefined };
}

export function hubHeaders(config: HubConfig): Record<string, string> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (config.secret) headers.authorization = `Bearer ${config.secret}`;
  return headers;
}

export class HubClient {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: HubConfig) {
    this.fetchImpl = config.fetch ?? fetch;
  }

  url(pathname: string, params: Record<string, string> = {}): string {
    const url = new URL(this.config.url + pathname);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    return url.href;
  }

  private async getJson<T>(pathname: string, params: Record<string, string> = {}): Promise<{ status: number; body: T | null }> {
    const response = await this.fetchImpl(this.url(pathname, params), {
      headers: hubHeaders(this.config),
      signal: AbortSignal.timeout(30_000)
    });
    if (!response.ok) {
      await response.arrayBuffer().catch(() => undefined);
      if (response.status === 401) throw new HubError('Hub가 시크릿을 거부했습니다 (401)', 401);
      return { status: response.status, body: null };
    }
    return { status: response.status, body: (await response.json()) as T };
  }

  async stats(): Promise<HubStats> {
    const { status, body } = await this.getJson<HubStats>('/api/stats');
    if (!body) throw new HubError(`Hub /api/stats 응답 오류 (${status})`, status);
    return body;
  }

  /** 공유된 모델 별칭 설정. 이 기능이 없는 Hub이면 null. */
  async modelAliasSettings(): Promise<HubSyncSettingsDocument | null> {
    const { body } = await this.getJson<HubSyncSettingsDocument>('/api/sync/settings/modelAliases');
    if (!body || !Number.isSafeInteger(body.revision)) return null;
    return body;
  }

  async fixedRangeIndex(deviceId: string): Promise<HubFixedRangeIndex | null> {
    const { body } = await this.getJson<HubFixedRangeIndex>('/api/fixed-ranges', { deviceId, daily: '1' });
    if (!body || typeof body.revision !== 'string' || !body.ranges || typeof body.ranges !== 'object') return null;
    return body;
  }

  /** fixed-range 리비전의 모든 페이지를 가져온다. 도중에 리비전이 바뀌면 null. */
  async fixedRangePages(deviceId: string, index: HubFixedRangeIndex): Promise<HubFixedRangeRow[][] | null> {
    let pageCount = 0;
    for (const range of Object.values(index.ranges)) {
      if (Number.isInteger(range.firstPage) && Number.isInteger(range.pageCount)) {
        pageCount = Math.max(pageCount, range.firstPage + range.pageCount);
      }
    }
    const pages: HubFixedRangeRow[][] = [];
    for (let offset = 0; offset < pageCount; offset += 6) {
      const batch = await Promise.all(
        Array.from({ length: Math.min(6, pageCount - offset) }, async (_, i) => {
          const { body } = await this.getJson<{ rows?: HubFixedRangeRow[] }>('/api/fixed-ranges', {
            deviceId,
            daily: '1',
            revision: index.revision,
            page: String(offset + i)
          });
          return Array.isArray(body?.rows) ? body.rows : null;
        })
      );
      for (const rows of batch) {
        if (!rows) return null;
        pages.push(rows);
      }
    }
    return pages;
  }

  async allTimeProjects(deviceId: string, revision: string): Promise<Record<string, HubProjectRow> | null> {
    const index = await this.getJson<{ revision?: string; pageCount?: number }>('/api/all-time-projects', { deviceId });
    const pageCount = index.body?.pageCount;
    if (!index.body || index.body.revision !== revision || !Number.isInteger(pageCount) || !pageCount) return null;
    const projects: Record<string, HubProjectRow> = {};
    for (let page = 0; page < pageCount; page += 1) {
      const { body } = await this.getJson<{ rows?: [string, HubProjectRow][] }>('/api/all-time-projects', {
        deviceId,
        revision,
        page: String(page)
      });
      if (!Array.isArray(body?.rows)) return null;
      for (const [key, row] of body.rows) projects[key] = row;
    }
    return projects;
  }
}
