import { afterEach, describe, expect, it, vi } from 'vitest';

/** 환경 변수를 정한 뒤 설정 파일을 새로 읽는다. */
async function loadConfig(value: string | undefined) {
  vi.stubEnv('ALLOWED_DEV_ORIGINS', value);
  vi.resetModules();
  return (await import('../../next.config')).default;
}

describe('next.config', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('ALLOWED_DEV_ORIGINS를 쉼표로 나누고 공백을 없애 허용 호스트로 쓴다', async () => {
    const config = await loadConfig(' 192.168.0.8 , dev.local,, ');

    expect(config.allowedDevOrigins).toEqual(['192.168.0.8', 'dev.local']);
  });

  it('값이 없거나 비어 있으면 허용 호스트를 정하지 않는다', async () => {
    for (const value of [undefined, '', ' , ']) {
      expect((await loadConfig(value)).allowedDevOrigins).toBeUndefined();
    }
  });

  it('에이전트용 AGENTS.md 생성 옵션은 계속 꺼 둔다', async () => {
    const config = await loadConfig(undefined);

    expect(config.agentRules).toBe(false);
    expect(config.experimental?.agentUpgrade).toBe(false);
  });
});
