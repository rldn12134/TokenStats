import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The Docker image uses the standalone server; `npm start` uses `next start`.
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  serverExternalPackages: ['better-sqlite3']
};

export default nextConfig;
