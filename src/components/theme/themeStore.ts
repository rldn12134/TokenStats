import {
  parseThemePreference,
  PREFERS_LIGHT_QUERY,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ThemePreference
} from '@/shared/theme';

/** globals.css의 색 페이드(200ms)가 끝날 때까지 전환 표시를 둔다. */
const SWITCH_MS = 250;

const listeners = new Set<() => void>();
let switchTimer: ReturnType<typeof setTimeout> | undefined;

function prefersLight(): boolean {
  try {
    return matchMedia(PREFERS_LIGHT_QUERY).matches;
  } catch {
    return false;
  }
}

/** 저장된 선택. 저장소를 읽을 수 없으면(사생활 보호 모드 등) system. */
export function readThemePreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

/** html에 실제 테마를 붙인다. animate이면 색이 잠깐 페이드되도록 전환 표시를 붙였다 뗀다. */
export function applyTheme(preference: ThemePreference, options: { animate?: boolean } = {}): void {
  const root = document.documentElement;
  const theme = resolveTheme(preference, prefersLight());
  if (options.animate) {
    root.classList.add('theme-switching');
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => root.classList.remove('theme-switching'), SWITCH_MS);
  }
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export function setThemePreference(preference: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // 저장하지 못해도 이번 화면에는 적용한다.
  }
  applyTheme(preference, { animate: true });
  for (const listener of listeners) listener();
}

/** 선택 변화, 다른 탭의 변경, OS 설정 변화를 듣는다. OS 변화는 system을 고른 상태에서만 따른다. */
export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  const media = matchMedia(PREFERS_LIGHT_QUERY);
  const onMediaChange = () => {
    if (readThemePreference() === 'system') applyTheme('system', { animate: true });
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyTheme(readThemePreference(), { animate: true });
    listener();
  };
  media.addEventListener('change', onMediaChange);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener('change', onMediaChange);
    window.removeEventListener('storage', onStorage);
  };
}
