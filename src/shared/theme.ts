/** 사용자가 고른 테마. system은 기기(OS) 설정을 따른다. */
export type ThemePreference = 'system' | 'light' | 'dark';
/** 실제로 화면에 적용되는 테마. */
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'tokenstats:theme';
export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];
export const PREFERS_LIGHT_QUERY = '(prefers-color-scheme: light)';

export function parseThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function resolveTheme(preference: ThemePreference, prefersLight: boolean): ResolvedTheme {
  if (preference === 'system') return prefersLight ? 'light' : 'dark';
  return preference;
}

/**
 * `<head>`에서 첫 그림 전에 실행해 html에 테마를 붙인다. 깜빡임을 막는다.
 * 저장소를 읽을 수 없으면(사생활 보호 모드 등) OS 설정을 따른다.
 */
export const THEME_INIT_SCRIPT = `(function(){var p='system';try{p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}try{if(p!=='light'&&p!=='dark'){p=matchMedia(${JSON.stringify(PREFERS_LIGHT_QUERY)}).matches?'light':'dark'}var r=document.documentElement;r.dataset.theme=p;r.style.colorScheme=p}catch(e){}})()`;
