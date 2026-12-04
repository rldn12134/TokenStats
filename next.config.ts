import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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
