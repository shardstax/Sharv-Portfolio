import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  output: 'standalone',
  // Kept as real packages so the standalone image can also run scripts/owner.mjs.
  serverExternalPackages: ['postgres', 'bcryptjs'],
  // The link preview reads its font from disk, so the standalone build must carry it.
  outputFileTracingIncludes: {
    '/opengraph-image': ['./src/app/lab/fonts/space-grotesk-600.ttf'],
    '/lab/opengraph-image': ['./src/app/lab/fonts/space-grotesk-600.ttf'],
  },
  async headers() {
    return [
      {
        source: '/studio/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ];
  },
};

export default nextConfig;
