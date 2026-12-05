// 배너 목업 2차: 설계 문서 반영 (대표 이미지, 모델 5개·간격 36px, 모델 아이콘, 강조색 프리셋)
const fs = require('fs');
const path = require('path');
const out = process.argv[2];
const ICONS_DIR = process.argv[3];

const PALETTE = ['#ff7a45', '#ffb35c', '#35d0a0', '#f4d35e', '#5ab8ff', '#f472b6', '#a3e635', '#22d3ee', '#fb923c', '#c084fc'];
function hashName(name) {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
// 제공사: 단색 아이콘 + 제공사 색
function loadIcon(file) {
  const raw = fs.readFileSync(path.join(ICONS_DIR, file), 'utf8');
  return raw.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '');
}
const PROVIDERS = [
  { re: /^claude/, icon: 'claude', color: '#d97757' },
  { re: /^(gpt|o[134]|codex|chatgpt)/, icon: 'openai', color: '#10a37f' },
  { re: /^(gemini|gemma)/, icon: 'gemini', color: '#4f8df8' }
];
const ICON_CACHE = {};
function providerOf(name) {
  const n = name.toLowerCase().split('/').pop();
  return PROVIDERS.find((p) => p.re.test(n)) ?? null;
}
// 같은 제공사 모델끼리는 등급 단어로 밝기를 달리한다(기본 / 조금 밝게 / 더 밝게).
function tierOf(name) {
  const parts = name.toLowerCase().split('/').pop().split(/[-_.:\s]+/);
  if (parts.some((p) => ['haiku', 'flash', 'mini', 'nano', 'lite', 'small'].includes(p))) return 0.45;
  if (parts.some((p) => ['sonnet', 'codex', 'medium'].includes(p))) return 0.25;
  return 0;
}
function modelColor(name) {
  const p = providerOf(name);
  if (!p) return PALETTE[hashName(name) % PALETTE.length];
  return mix(p.color, '#ffffff', tierOf(name));
}
function marker(name, x, y, size, th, mode) {
  const p = mode === 'icon' ? providerOf(name) : null;
  if (!p) return `<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size * 0.24}" fill="${modelColor(name)}"/>`;
  ICON_CACHE[p.icon] ??= loadIcon(`${p.icon}.svg`);
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${modelColor(name)}" fill-rule="evenodd">${ICON_CACHE[p.icon]}</svg>`;
}

const ACCENTS = [
  ['blue', '파랑', '#2f7bff'], ['sky', '하늘', '#38bdf8'], ['teal', '청록', '#2dd4bf'], ['green', '초록', '#3fb950'],
  ['lime', '라임', '#a3e635'], ['yellow', '노랑', '#facc15'], ['orange', '주황', '#ff8a3d'], ['red', '빨강', '#f05252'],
  ['pink', '분홍', '#f472b6'], ['purple', '보라', '#a78bfa'], ['indigo', '남색', '#6366f1'], ['gray', '회색', '#9ca3af']
];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
function grassFor(accent, dark) {
  if (accent === '#2f7bff') return dark ? ['#12151b', '#0c2650', '#11408f', '#1a62d4', '#3b8bff', '#9cc8ff'] : ['#eef1f5', '#cfe0ff', '#9cc0ff', '#5f9bff', '#2f7bff', '#1a56d6'];
  return dark
    ? ['#12151b', mix('#08090b', accent, 0.25), mix('#08090b', accent, 0.45), mix('#08090b', accent, 0.7), accent, mix(accent, '#ffffff', 0.55)]
    : ['#eef1f5', mix('#ffffff', accent, 0.22), mix('#ffffff', accent, 0.45), mix('#ffffff', accent, 0.72), accent, mix(accent, '#000000', 0.3)];
}
function theme(dark, accent = '#2f7bff') {
  const base = dark
    ? { bg: '#08090b', stroke: '#1b1e24', text: '#f4f6f9', muted: '#8d939e', faint: '#5f6570', track: '#14171c', pill: '#0e1014', tile: ['#1a1d24', '#0e1014'] }
    : { bg: '#ffffff', stroke: '#e4e7ec', text: '#0b0d12', muted: '#5f6570', faint: '#8d939e', track: '#eef1f5', pill: '#f4f6f9', tile: ['#eef1f5', '#e2e6ec'] };
  const token = accent === '#2f7bff' ? (dark ? '#6aa6ff' : '#2f7bff') : dark ? mix(accent, '#ffffff', 0.25) : mix(accent, '#000000', 0.15);
  return { ...base, token, grass: grassFor(accent, dark) };
}

const data = {
  name: 'TokenStats', slug: 'token-stats', period: '전체 기간', tokens: '933M', cost: '$3,918.45', active: '314시간', activeDays: 134,
  models: [
    { name: 'claude-opus-4', tokens: '457.7M', share: 0.491 },
    { name: 'claude-sonnet-4', tokens: '236.1M', share: 0.253 },
    { name: 'gpt-5', tokens: '119.6M', share: 0.128 },
    { name: 'gemini-2.5-pro', tokens: '30.2M', share: 0.032 },
    { name: 'claude-haiku-4', tokens: '14.8M', share: 0.016 },
    { name: 'local-llm', tokens: '9.1M', share: 0.010 }
  ]
};

let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const G26 = Array.from({ length: 26 }, (_, w) => Array.from({ length: 7 }, (_, d) => {
  if (w === 25 && d > 4) return -1;
  const r = rnd() * (0.6 + 0.4 * Math.sin(w / 3) ** 2);
  return r < 0.25 ? 0 : r < 0.45 ? 1 : r < 0.6 ? 2 : r < 0.75 ? 3 : r < 0.88 ? 4 : 5;
}));
const G16 = G26.slice(-16);
const MONTHS = [{ w: 1, l: '6월' }, { w: 5, l: '7월' }, { w: 10, l: '8월' }, { w: 14, l: '9월' }, { w: 18, l: '10월' }, { w: 23, l: '11월' }];
const SANS = "Figtree, Pretendard, -apple-system, 'Segoe UI', 'Malgun Gothic', sans-serif";
const W = 520, PAD = 22, INNER = W - PAD * 2;
const t = (x, y, s, txt, o = '') => `<text x="${x}" y="${y}" font-size="${s}" ${o}>${txt}</text>`;

function grass(g, x0, y0, cell, gap, th, monthsOn) {
  let s = '';
  const step = cell + gap;
  if (monthsOn) for (const m of MONTHS) s += t(x0 + m.w * step, y0 - 6, 9.5, m.l, `fill="${th.faint}"`);
  g.forEach((wk, w) => wk.forEach((lv, d) => {
    if (lv >= 0) s += `<rect x="${x0 + w * step}" y="${y0 + d * step}" width="${cell}" height="${cell}" rx="${cell > 10 ? 2.5 : 2}" fill="${th.grass[lv]}"/>`;
  }));
  return s;
}
// 대표 이미지 예시(실제 배너에서는 업로드 이미지를 96px PNG data: 주소로 넣는다)
function projectImage(x, y, size, id) {
  const r = size / 4;
  return `<defs><linearGradient id="pi${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6aa6ff"/><stop offset="1" stop-color="#1a56d6"/></linearGradient></defs>` +
    `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}" fill="url(#pi${id})"/>` +
    [0.32, 0.5, 0.68].map((fx, i) => {
      const h = size * [0.28, 0.46, 0.36][i];
      return `<rect x="${x + size * fx - size * 0.06}" y="${y + size * 0.74 - h}" width="${size * 0.12}" height="${h}" rx="${size * 0.04}" fill="#fff" opacity="${0.75 + i * 0.1}"/>`;
    }).join('');
}
function pill(xRight, y, txt, th) {
  const w = 62;
  return `<rect x="${xRight - w}" y="${y}" width="${w}" height="22" rx="11" fill="${th.pill}" stroke="${th.stroke}"/>` + t(xRight - w / 2, y + 15, 11, txt, `fill="${th.muted}" text-anchor="middle"`);
}

function full(th, id, mode = 'icon', count = 6) {
  const models = data.models.slice(0, count);
  const ROW = 36, modelsTop = 160, modelsH = 22 + models.length * ROW;
  const line2 = modelsTop + modelsH, grassTop = line2 + 50;
  const H = grassTop + 7 * 17.1 + 30;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${SANS}">` +
    `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${th.bg}" stroke="${th.stroke}"/>`;
  s += projectImage(PAD, 18, 28, id) + t(PAD + 38, 37, 16, data.name, `fill="${th.text}" font-weight="700" letter-spacing="-0.01em"`) + pill(W - PAD, 21, data.period, th);
  const items = [['토큰', data.tokens, th.token], ['비용', data.cost, th.text], ['활성 시간', data.active, th.text]];
  items.forEach(([l, v, c], i) => { s += t(PAD + (INNER / 3) * i, 80, 11.5, l, `fill="${th.muted}"`) + t(PAD + (INNER / 3) * i, 111, 26, v, `fill="${c}" font-weight="700" letter-spacing="-0.02em"`); });
  s += `<line x1="${PAD}" x2="${W - PAD}" y1="136" y2="136" stroke="${th.stroke}"/>`;
  s += t(PAD, modelsTop, 11.5, '사용 모델', `fill="${th.muted}"`);
  models.forEach((m, i) => {
    const yy = modelsTop + 26 + i * ROW, c = modelColor(m.name);
    s += marker(m.name, PAD, yy - 13, 16, th, mode) + t(PAD + 24, yy, 13, m.name, `fill="${th.text}" font-weight="500"`) +
      t(PAD + INNER, yy, 12, `${m.tokens} <tspan fill="${th.faint}">· ${(m.share * 100).toFixed(1)}%</tspan>`, `fill="${th.muted}" text-anchor="end"`) +
      `<rect x="${PAD}" y="${yy + 9}" width="${INNER}" height="4" rx="2" fill="${th.track}"/>` +
      `<rect x="${PAD}" y="${yy + 9}" width="${Math.max(3, Math.round(INNER * m.share / data.models[0].share))}" height="4" rx="2" fill="${c}"/>`;
  });
  s += `<line x1="${PAD}" x2="${W - PAD}" y1="${line2}" y2="${line2}" stroke="${th.stroke}"/>`;
  s += t(PAD, line2 + 24, 11.5, '활동', `fill="${th.muted}"`) + t(W - PAD, line2 + 24, 11.5, `최근 26주 · ${data.activeDays}일`, `fill="${th.faint}" text-anchor="end"`);
  const cell = 14.5, gap = 2.6, gw = 26 * (cell + gap) - gap;
  s += grass(G26, PAD + (INNER - gw) / 2, grassTop, cell, gap, th, true);
  s += t(W - PAD, H - 10, 9.5, 'TokenStats', `fill="${th.faint}" text-anchor="end" font-weight="600"`);
  return s + `</svg>`;
}

function card(th, id, mode = 'icon') {
  const H = 232;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${SANS}">` +
    `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${th.bg}" stroke="${th.stroke}"/>`;
  s += projectImage(PAD, 20, 44, id) + t(PAD + 58, 39, 16, data.name, `fill="${th.text}" font-weight="700"`) + t(PAD + 58, 57, 11.5, `/${data.slug}`, `fill="${th.faint}"`) + pill(W - PAD, 21, data.period, th);
  s += t(PAD, 128, 42, data.tokens, `fill="${th.text}" font-weight="700" letter-spacing="-0.03em"`) + t(PAD + 112, 128, 14, '토큰', `fill="${th.muted}" font-weight="500"`);
  s += grass(G16, W - PAD - (16 * 10 - 2), 84, 8, 2, th, false);
  s += `<line x1="${PAD}" x2="${W - PAD}" y1="160" y2="160" stroke="${th.stroke}"/>`;
  s += t(PAD, 184, 11, '비용', `fill="${th.muted}"`) + t(PAD, 205, 14, data.cost, `fill="${th.text}" font-weight="700"`);
  s += t(PAD + 110, 184, 11, '활성 시간', `fill="${th.muted}"`) + t(PAD + 110, 205, 14, data.active, `fill="${th.text}" font-weight="700"`);
  s += t(PAD + 205, 184, 11, '주요 모델', `fill="${th.muted}"`);
  let x = PAD + 205;
  for (const m of data.models) {
    const w = 18 + m.name.length * 6.6;
    if (x + w > W - PAD) break;
    s += marker(m.name, x, 193, 14, th, mode) + t(x + 18, 205, 12, m.name, `fill="${th.text}" font-weight="600"`);
    x += w + 12;
  }
  return s + `</svg>`;
}

const id = () => Math.random().toString(36).slice(2, 7);
const box = (bg, cap, svg) => `<div class="bn-bg" style="background:${bg};${bg === '#ffffff' ? 'border:1px solid #d0d7de' : ''}"><span class="bn-cap" style="color:${bg === '#ffffff' ? '#656d76' : '#8b949e'}">${cap}</span>${svg}</div>`;
const swatches = ACCENTS.map(([k, label, c]) => `<div class="sw"><span style="background:${c}"></span>${label}${k === 'blue' ? ' (기본)' : ''}</div>`).join('');

const html = `<style>
@font-face{font-family:Figtree;src:url(/files/figtree.woff2) format('woff2');font-weight:300 900}
@font-face{font-family:Pretendard;src:url(/files/pretendard.woff2) format('woff2');font-weight:45 920}
.bn-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:16px;margin:12px 0 28px}
.bn-bg{border-radius:10px;padding:28px 18px 18px;position:relative}
.bn-cap{position:absolute;top:7px;left:12px;font-size:11px}
.bn-bg svg{display:block;width:100%;height:auto}
.sws{display:flex;flex-wrap:wrap;gap:10px 16px;margin:10px 0 24px}
.sw{display:flex;align-items:center;gap:6px;font-size:13px}.sw span{width:18px;height:18px;border-radius:5px;display:inline-block}
</style>
<h2>배너 목업 3차 (단색 로고 + 제공사 색)</h2>
<p class="subtitle">대표 이미지, 모델 6개(간격 36px), 단색 모델 로고를 제공사 색으로(같은 제공사는 밝기 차이, 로고 없는 local-llm은 색 점), 강조색 프리셋을 넣었습니다.</p>
<h3>전체형 (A) · 파랑 기본</h3>
<div class="bn-pair">${box('#0d1117', 'GitHub 어두운 화면', full(theme(true), id()))}${box('#ffffff', 'GitHub 밝은 화면', full(theme(false), id()))}</div>
<h3>카드형 (C) · 파랑 기본</h3>
<div class="bn-pair">${box('#0d1117', 'GitHub 어두운 화면', card(theme(true), id()))}${box('#ffffff', 'GitHub 밝은 화면', card(theme(false), id()))}</div>
<h3>강조색 12가지</h3>
<div class="sws">${swatches}</div>
<h3>다른 강조색 예시와 "색" 모드</h3>
<div class="bn-pair">${box('#0d1117', '전체형 · 보라 · 모델 3개 · 모델 표시: 색', full(theme(true, '#a78bfa'), id(), 'color', 3))}${box('#ffffff', '카드형 · 초록 · 모델 표시: 로고', card(theme(false, '#3fb950'), id()))}</div>`;
fs.writeFileSync(out, html);
console.log('wrote', out, html.length);
