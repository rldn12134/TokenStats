// 배너 목업 생성기: 시안 3개 × (GitHub 어두운/밝은 배경) SVG를 하나의 HTML 조각으로 만든다.
const fs = require('fs');
const out = process.argv[2];

const PALETTE = ['#ff7a45', '#ffb35c', '#35d0a0', '#f4d35e', '#5ab8ff', '#f472b6', '#a3e635', '#22d3ee', '#fb923c', '#c084fc'];
function modelColor(name) {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  return PALETTE[(h >>> 0) % PALETTE.length];
}

const data = {
  name: 'TokenStats', slug: 'token-stats', period: '전체 기간',
  tokens: '933M', cost: '$3,918.45', active: '314시간', activeDays: 134,
  models: [
    { name: 'claude-opus-4', tokens: '457.7M', share: 0.491 },
    { name: 'claude-sonnet-4', tokens: '236.1M', share: 0.253 },
    { name: 'gpt-5', tokens: '119.6M', share: 0.128 }
  ]
};

let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
function levels(weeks) {
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      if (w === weeks - 1 && d > 4) return -1; // 미래
      const r = rnd() * (0.6 + 0.4 * Math.sin(w / 3) ** 2);
      return r < 0.25 ? 0 : r < 0.45 ? 1 : r < 0.6 ? 2 : r < 0.75 ? 3 : r < 0.88 ? 4 : 5;
    })
  );
}
const G26 = levels(26);
const G16 = G26.slice(-16);
const MONTHS = [{ w: 1, l: '6월' }, { w: 5, l: '7월' }, { w: 10, l: '8월' }, { w: 14, l: '9월' }, { w: 18, l: '10월' }, { w: 23, l: '11월' }];

const THEME = {
  dark: {
    bg: '#08090b', stroke: '#1b1e24', text: '#f4f6f9', muted: '#8d939e', faint: '#5f6570', track: '#14171c',
    pill: '#0e1014', token: '#6aa6ff', tile: ['#1a1d24', '#0e1014'],
    grass: ['#12151b', '#0c2650', '#11408f', '#1a62d4', '#3b8bff', '#9cc8ff']
  },
  light: {
    bg: '#ffffff', stroke: '#e4e7ec', text: '#0b0d12', muted: '#5f6570', faint: '#8d939e', track: '#eef1f5',
    pill: '#f4f6f9', token: '#2f7bff', tile: ['#eef1f5', '#e2e6ec'],
    grass: ['#eef1f5', '#cfe0ff', '#9cc0ff', '#5f9bff', '#2f7bff', '#1a56d6']
  }
};
const SANS = "Figtree, Pretendard, -apple-system, 'Segoe UI', 'Malgun Gothic', sans-serif";
const W = 520, PAD = 22, INNER = W - PAD * 2;

const t = (x, y, s, txt, o = '') => `<text x="${x}" y="${y}" font-size="${s}" ${o}>${txt}</text>`;

function grass(g, x0, y0, cell, gap, th, monthsOn) {
  let s = '';
  const step = cell + gap;
  if (monthsOn) for (const m of MONTHS) s += t(x0 + m.w * step, y0 - 6, 9.5, m.l, `fill="${th.faint}"`);
  g.forEach((wk, w) => wk.forEach((lv, d) => {
    if (lv < 0) return;
    s += `<rect x="${x0 + w * step}" y="${y0 + d * step}" width="${cell}" height="${cell}" rx="${cell > 10 ? 2.5 : 2}" fill="${th.grass[lv]}"/>`;
  }));
  return s;
}

function logo(x, y, id, glow) {
  return `<defs><linearGradient id="lg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6aa6ff"/><stop offset="1" stop-color="#2f7bff"/></linearGradient>` +
    (glow ? `<filter id="gl${id}" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter>` : '') + `</defs>` +
    (glow ? `<rect x="${x}" y="${y}" width="12" height="12" rx="3.5" fill="#2f7bff" opacity=".8" filter="url(#gl${id})"/>` : '') +
    `<rect x="${x}" y="${y}" width="12" height="12" rx="3.5" fill="url(#lg${id})"/>`;
}

function pill(xRight, y, txt, th) {
  const w = 62;
  return `<rect x="${xRight - w}" y="${y}" width="${w}" height="22" rx="11" fill="${th.pill}" stroke="${th.stroke}"/>` +
    t(xRight - w / 2, y + 15, 11, txt, `fill="${th.muted}" text-anchor="middle"`);
}

function stats(y, th, big = 26) {
  const items = [['토큰', data.tokens, th.token], ['비용', data.cost, th.text], ['활성 시간', data.active, th.text]];
  const col = INNER / 3;
  return items.map(([l, v, c], i) =>
    t(PAD + col * i, y, 11.5, l, `fill="${th.muted}"`) +
    t(PAD + col * i, y + 31, big, v, `fill="${c}" font-weight="700" letter-spacing="-0.02em"`)).join('');
}

function models(y, th) {
  let s = t(PAD, y, 11.5, '사용 모델', `fill="${th.muted}"`);
  data.models.forEach((m, i) => {
    const yy = y + 22 + i * 30, c = modelColor(m.name);
    s += `<circle cx="${PAD + 4}" cy="${yy - 4}" r="3.5" fill="${c}"/>` +
      t(PAD + 14, yy, 13, m.name, `fill="${th.text}" font-weight="500"`) +
      t(PAD + INNER, yy, 12, `${m.tokens} <tspan fill="${th.faint}">· ${(m.share * 100).toFixed(1)}%</tspan>`, `fill="${th.muted}" text-anchor="end"`) +
      `<rect x="${PAD}" y="${yy + 7}" width="${INNER}" height="4" rx="2" fill="${th.track}"/>` +
      `<rect x="${PAD}" y="${yy + 7}" width="${Math.round(INNER * m.share / data.models[0].share * 0.98)}" height="4" rx="2" fill="${c}"/>`;
  });
  return s;
}

function designA(th, id, glow) {
  const H = 470;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${SANS}">`;
  if (glow) {
    s += `<defs><radialGradient id="rg${id}" cx="0.5" cy="0" r="0.75"><stop offset="0" stop-color="#2f7bff" stop-opacity="${th === THEME.dark ? 0.22 : 0.10}"/><stop offset="1" stop-color="#2f7bff" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="bd${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${th === THEME.dark ? '#33507f' : '#bcd3ff'}"/><stop offset=".45" stop-color="${th.stroke}"/></linearGradient></defs>`;
  }
  s += `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${th.bg}" stroke="${glow ? `url(#bd${id})` : th.stroke}"/>`;
  if (glow) s += `<rect x=".5" y=".5" width="${W - 1}" height="200" rx="14" fill="url(#rg${id})"/>`;
  s += logo(PAD, 24, id, glow) + t(PAD + 20, 35, 16, data.name, `fill="${th.text}" font-weight="700" letter-spacing="-0.01em"`) + pill(W - PAD, 18, data.period, th);
  s += stats(78, th) + `<line x1="${PAD}" x2="${W - PAD}" y1="134" y2="134" stroke="${th.stroke}"/>`;
  s += models(160, th) + `<line x1="${PAD}" x2="${W - PAD}" y1="268" y2="268" stroke="${th.stroke}"/>`;
  s += t(PAD, 292, 11.5, '활동', `fill="${th.muted}"`) + t(W - PAD, 292, 11.5, `최근 26주 · ${data.activeDays}일`, `fill="${th.faint}" text-anchor="end"`);
  const cell = 14.5, gap = 2.6, gw = 26 * (cell + gap) - gap;
  s += grass(G26, PAD + (INNER - gw) / 2, 318, cell, gap, th, true);
  s += t(W - PAD, H - 12, 9.5, 'TokenStats', `fill="${th.faint}" text-anchor="end" font-weight="600"`);
  return s + `</svg>`;
}

function designC(th, id) {
  const H = 232;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${SANS}">` +
    `<defs><linearGradient id="tg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${th.tile[0]}"/><stop offset="1" stop-color="${th.tile[1]}"/></linearGradient></defs>` +
    `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${th.bg}" stroke="${th.stroke}"/>`;
  s += `<rect x="${PAD}" y="20" width="44" height="44" rx="11" fill="url(#tg${id})"/>` + t(PAD + 22, 49, 19, 'T', `fill="${th.text}" font-weight="700" text-anchor="middle"`);
  s += t(PAD + 58, 39, 16, data.name, `fill="${th.text}" font-weight="700"`) + t(PAD + 58, 57, 11.5, `/${data.slug}`, `fill="${th.faint}"`) + pill(W - PAD, 21, data.period, th);
  s += t(PAD, 128, 42, data.tokens, `fill="${th.text}" font-weight="700" letter-spacing="-0.03em"`) + t(PAD + 112, 128, 14, '토큰', `fill="${th.muted}" font-weight="500"`);
  s += grass(G16, W - PAD - (16 * 10 - 2), 84, 8, 2, th, false);
  s += `<line x1="${PAD}" x2="${W - PAD}" y1="160" y2="160" stroke="${th.stroke}"/>`;
  s += t(PAD, 184, 11, '비용', `fill="${th.muted}"`) + t(PAD, 205, 14, data.cost, `fill="${th.text}" font-weight="700"`);
  s += t(PAD + 120, 184, 11, '활성 시간', `fill="${th.muted}"`) + t(PAD + 120, 205, 14, data.active, `fill="${th.text}" font-weight="700"`);
  s += t(PAD + 230, 184, 11, '주요 모델', `fill="${th.muted}"`);
  let x = PAD + 230;
  data.models.slice(0, 2).forEach((m) => {
    s += `<circle cx="${x + 4}" cy="200" r="3.5" fill="${modelColor(m.name)}"/>` + t(x + 12, 205, 12.5, m.name, `fill="${th.text}" font-weight="600"`);
    x += 12 + m.name.length * 7 + 14;
  });
  return s + `</svg>`;
}

const pair = (fn) => `<div class="bn-pair">
  <div class="bn-bg" style="background:#0d1117"><span class="bn-cap" style="color:#8b949e">GitHub 어두운 화면</span>${fn(THEME.dark, Math.random().toString(36).slice(2, 7))}</div>
  <div class="bn-bg" style="background:#ffffff;border:1px solid #d0d7de"><span class="bn-cap" style="color:#656d76">GitHub 밝은 화면</span>${fn(THEME.light, Math.random().toString(36).slice(2, 7))}</div>
</div>`;

const html = `<style>
@font-face{font-family:Figtree;src:url(/files/figtree.woff2) format('woff2');font-weight:300 900}
@font-face{font-family:Pretendard;src:url(/files/pretendard.woff2) format('woff2');font-weight:45 920}
.bn-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:16px;margin:12px 0 4px}
.bn-bg{border-radius:10px;padding:28px 18px 18px;position:relative}
.bn-cap{position:absolute;top:7px;left:12px;font-size:11px}
.bn-bg svg{display:block;width:100%;height:auto}
.bn-note{font-size:13px;opacity:.8;margin:2px 0 0}
</style>
<h2>배너 분위기 시안</h2>
<p class="subtitle">세 시안 모두 같은 데이터입니다. 어두운·밝은 README 배경에서 어떻게 보이는지 함께 보여줍니다. 마음에 드는 시안을 눌러 고르고, 터미널에 의견을 적어 주세요.</p>
<div class="options">
  <div class="option" data-choice="a" onclick="toggleSelect(this)"><div class="letter">A</div><div class="content">
    <h3>사이트 패널 그대로 (구성 유지)</h3>
    <p class="bn-note">지금 배너와 같은 순서(숫자 → 모델 → 26주 잔디). 사이트의 검정 패널, 파란 잔디 6단계, 모델별 고정 색, 14px 모서리. 왼쪽 초록 줄 대신 파란 로고.</p>
    ${pair((th, id) => designA(th, id, false))}
  </div></div>
  <div class="option" data-choice="b" onclick="toggleSelect(this)"><div class="letter">B</div><div class="content">
    <h3>A + 파란 빛 번짐</h3>
    <p class="bn-note">A와 같은 구성에 사이트 상단처럼 위쪽 파란 빛 번짐과 빛나는 로고, 위쪽이 밝은 테두리. 조금 더 Tokscale 느낌.</p>
    ${pair((th, id) => designA(th, id, true))}
  </div></div>
  <div class="option" data-choice="c" onclick="toggleSelect(this)"><div class="letter">C</div><div class="content">
    <h3>홈 카드형 (짧은 배너)</h3>
    <p class="bn-note">사이트 홈 카드와 같은 모양. 높이가 절반 정도로 줄고 16주 작은 잔디. 대신 모델별 막대 순위는 빠지고 주요 모델 이름만 남습니다.</p>
    ${pair(designC)}
  </div></div>
</div>`;
fs.writeFileSync(out, html);
console.log('wrote', out, html.length);
