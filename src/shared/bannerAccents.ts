/** 배너 강조색 프리셋. 순서는 관리자 화면의 견본 순서다. */
export const BANNER_ACCENT_KEYS = [
  'blue', 'sky', 'teal', 'green', 'lime', 'yellow', 'orange', 'red', 'pink', 'purple', 'indigo', 'gray'
] as const;
export type BannerAccent = (typeof BANNER_ACCENT_KEYS)[number];

export interface AccentPalette {
  label: string;
  color: string;
  /** `grass`는 빈 칸(0단계)부터 6단계, `token`은 강조 글자색이다. */
  dark: { grass: readonly string[]; token: string };
  light: { grass: readonly string[]; token: string };
}

/** 예전 설정의 기본 강조색. 사용자가 고른 색이 아니므로 지금의 기본값(파랑)으로 옮긴다. */
export const LEGACY_DEFAULT_ACCENT = '#39d353';

const EMPTY_DARK = '#12151b';
const EMPTY_LIGHT = '#eef1f5';
const PANEL_DARK = '#08090b';
const WHITE = '#ffffff';
const BLACK = '#000000';

function rgb(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** `from`에서 `to` 쪽으로 `ratio`(0~1)만큼 섞는다. */
function mix(from: string, to: string, ratio: number): string {
  const target = rgb(to);
  return `#${rgb(from)
    .map((c, i) => Math.round(c + (target[i] - c) * ratio).toString(16).padStart(2, '0'))
    .join('')}`;
}

function contrastOnWhite(hex: string): number {
  const [r, g, b] = rgb(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

/** 밝은 테마 잔디에서 이웃 단계끼리 필요한 최소 명암비(파랑 잔디의 가장 작은 차이와 비슷하게). */
export const LIGHT_GRASS_MIN_STEP = 1.18;

/**
 * 밝은 테마 잔디 색. 빈 칸 → 강조색(t=1) → 강조색을 검게 섞은 색(t=2, 검정 60%)으로 가는 길 위에서 고른다.
 * 처음 비율(1~5단계: 0.22, 0.45, 0.72, 1, 검정 30%)에서 시작하되, 앞 단계보다 충분히 진하지 않으면
 * 길을 따라 더 진한 쪽으로 옮긴다. 라임·노랑처럼 밝은 색도 단계가 구분되고, 이미 충분한 색은 그대로다.
 */
function lightGrass(color: string): string[] {
  const at = (t: number) => (t <= 1 ? mix(EMPTY_LIGHT, color, t) : mix(color, BLACK, (t - 1) * 0.6));
  const grass = [EMPTY_LIGHT];
  let previous = 0;
  for (const start of [0.22, 0.45, 0.72, 1, 1.5]) {
    let t = Math.max(start, previous + 0.01);
    const needed = contrastOnWhite(grass[grass.length - 1]) * LIGHT_GRASS_MIN_STEP;
    while (t < 2 && contrastOnWhite(at(t)) < needed) t += 0.01;
    previous = t;
    grass.push(at(Math.min(t, 2)));
  }
  return grass;
}

/** 조금 진하게 하되, 밝은 색(라임, 노랑 등)은 흰 배경 대비 3:1이 될 때까지 더 진하게 한다. */
function lightToken(color: string): string {
  let ratio = 0.15;
  while (contrastOnWhite(mix(color, BLACK, ratio)) < 3) ratio += 0.05;
  return mix(color, BLACK, ratio);
}

function palette(label: string, color: string): AccentPalette {
  return {
    label,
    color,
    dark: {
      grass: [
        EMPTY_DARK,
        mix(PANEL_DARK, color, 0.25),
        mix(PANEL_DARK, color, 0.45),
        mix(PANEL_DARK, color, 0.7),
        color,
        mix(color, WHITE, 0.55)
      ],
      token: mix(color, WHITE, 0.25)
    },
    light: {
      grass: lightGrass(color),
      token: lightToken(color)
    }
  };
}

export const BANNER_ACCENTS: Record<BannerAccent, AccentPalette> = {
  // 파랑은 사이트 잔디와 같은 정해진 값을 쓴다.
  blue: {
    label: '파랑',
    color: '#2f7bff',
    dark: { grass: [EMPTY_DARK, '#0c2650', '#11408f', '#1a62d4', '#3b8bff', '#9cc8ff'], token: '#6aa6ff' },
    light: { grass: [EMPTY_LIGHT, '#cfe0ff', '#9cc0ff', '#5f9bff', '#2f7bff', '#1a56d6'], token: '#2f7bff' }
  },
  sky: palette('하늘', '#38bdf8'),
  teal: palette('청록', '#2dd4bf'),
  green: palette('초록', '#3fb950'),
  lime: palette('라임', '#a3e635'),
  yellow: palette('노랑', '#facc15'),
  orange: palette('주황', '#ff8a3d'),
  red: palette('빨강', '#f05252'),
  pink: palette('분홍', '#f472b6'),
  purple: palette('보라', '#a78bfa'),
  indigo: palette('남색', '#6366f1'),
  gray: palette('회색', '#9ca3af')
};

/** `#rrggbb` 색과 RGB 거리가 가장 가까운 프리셋을 고른다. */
export function nearestAccent(hex: string): BannerAccent {
  const source = rgb(hex);
  const distance = (key: BannerAccent) =>
    Math.hypot(...rgb(BANNER_ACCENTS[key].color).map((c, i) => c - source[i]));
  return BANNER_ACCENT_KEYS.reduce((best, key) => (distance(key) < distance(best) ? key : best));
}
