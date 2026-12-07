import { describe, expect, it } from 'vitest';
import { parseThemePreference, resolveTheme, THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from '@/shared/theme';

describe('테마 값', () => {
  it('모르는 값은 system으로 읽는다', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
    for (const v of [null, undefined, '', 'Light', 'blue', 1]) expect(parseThemePreference(v)).toBe('system');
  });

  it('system은 OS 설정으로, 나머지는 고른 값으로 정한다', () => {
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
  });
});

describe('시작 스크립트', () => {
  // 스크립트를 가짜 window/document로 실행해 html에 붙는 값을 본다.
  function run(stored: string | null | Error, prefersLight: boolean) {
    const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
    const localStorage = {
      getItem: (key: string) => {
        if (stored instanceof Error) throw stored;
        return key === 'tokenstats:theme' ? stored : null;
      }
    };
    const matchMedia = (q: string) => ({ matches: q === '(prefers-color-scheme: light)' && prefersLight });
    new Function('document', 'localStorage', 'matchMedia', 'window', THEME_INIT_SCRIPT)(
      { documentElement: root },
      localStorage,
      matchMedia,
      { localStorage, matchMedia }
    );
    return root;
  }

  it('저장 값을 따르고 없으면 OS를 따른다', () => {
    expect(run('dark', true).dataset.theme).toBe('dark');
    expect(run('light', false).style.colorScheme).toBe('light');
    expect(run(null, true).dataset.theme).toBe('light');
    expect(run('weird', false).dataset.theme).toBe('dark');
  });

  it('localStorage가 예외를 던지면 OS를 따른다', () => {
    expect(run(new Error('denied'), true).dataset.theme).toBe('light');
  });

  it('키 이름을 한 곳에서 끼워 넣는다', () => {
    expect(THEME_STORAGE_KEY).toBe('tokenstats:theme');
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
  });
});
