import type { NextConfig } from 'next';

// `next dev`는 다른 호스트에서 온 개발용 자원 요청을 막는다. LAN IP 등으로 열 때만 환경 변수로 허용한다.
const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: allowedDevOrigins.length > 0 ? allowedDevOrigins : undefined,
  // `next dev`가 AI 에이전트용 AGENTS.md를 생성하지 않도록 비활성화한다.
  agentRules: false,
  // Docker 이미지는 standalone 서버를, `npm start`는 `next start`를 사용한다.
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  serverExternalPackages: ['better-sqlite3', 'subset-font', 'fontverter'],
  // 배너 글꼴을 자를 때 실행 중에 읽는 파일(standalone 출력에도 넣는다).
  // 키는 picomatch 글롭이라 `[slug]`의 대괄호를 이스케이프해야 경로 그대로 맞는다.
  outputFileTracingIncludes: {
    '/embed/\\[slug\\]': [
      './node_modules/pretendard/dist/web/static/woff2/Pretendard-{Regular,Medium,SemiBold,Bold}.woff2',
      './node_modules/harfbuzzjs/dist/harfbuzz-subset.wasm'
    ]
  },
  experimental: {
    // `next dev`/`next build`의 에이전트 업그레이드 안내도 AGENTS.md에 생성하지 않는다.
    agentUpgrade: false
  }
};

export default nextConfig;
