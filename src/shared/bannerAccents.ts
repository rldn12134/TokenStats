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
      // 라임, 노랑처럼 밝은 색도 1단계가 빈 칸보다 진하도록 빈 칸 색에서 섞기 시작한다.
      grass: [
        EMPTY_LIGHT,
        mix(EMPTY_LIGHT, color, 0.22),
        mix(EMPTY_LIGHT, color, 0.45),
        mix(EMPTY_LIGHT, color, 0.72),
        color,
        mix(color, BLACK, 0.3)
      ],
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
