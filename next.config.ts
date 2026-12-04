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
  serverExternalPackages: ['better-sqlite3'],
  experimental: {
    // `next dev`/`next build`의 에이전트 업그레이드 안내도 AGENTS.md에 생성하지 않는다.
    agentUpgrade: false
  }
};

export default nextConfig;
