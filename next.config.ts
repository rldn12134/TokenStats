import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Docker 이미지는 standalone 서버를, `npm start`는 `next start`를 사용한다.
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  serverExternalPackages: ['better-sqlite3']
};

export default nextConfig;
