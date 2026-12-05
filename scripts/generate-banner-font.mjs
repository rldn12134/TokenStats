// 배너 SVG에 넣을 Figtree 라틴 글꼴(woff2)을 base64 `@font-face` 규칙으로 만들어 src/shared/bannerFont.ts에 쓴다.
// 글꼴 라이선스(SIL OFL 1.1) 전문: src/shared/banner/FIGTREE-OFL.txt
// 사용법: node scripts/generate-banner-font.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packageDir = join(root, 'node_modules/@fontsource-variable/figtree');
const font = readFileSync(join(packageDir, 'files/figtree-latin-wght-normal.woff2'));
const { version } = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));

const css = `@font-face{font-family:Figtree;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2');font-weight:300 900}`;

const source = `/*
 * 생성 파일, 직접 고치지 않음. scripts/generate-banner-font.mjs로 다시 만든다.
 *
 * 글꼴: Figtree 라틴 가변 글꼴(@fontsource-variable/figtree ${version}, figtree-latin-wght-normal.woff2)
 * Copyright 2022 The Figtree Project Authors (https://github.com/erikdkennedy/figtree)
 * This Font Software is licensed under the SIL Open Font License, Version 1.1.
 * (https://openfontlicense.org)
 * 라이선스 전문: src/shared/banner/FIGTREE-OFL.txt
 */

/** 배너 SVG의 \`<style>\`에 넣는 Figtree \`@font-face\` 규칙(글꼴 파일을 data: 주소로 담는다). */
export const BANNER_FONT_CSS: string =
  ${JSON.stringify(css)};
`;

const target = join(root, 'src/shared/bannerFont.ts');
writeFileSync(target, source);
console.log(`${target} 작성 (${source.length.toLocaleString()}자)`);
