import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Permite compilar a un directorio alterno (p. ej. mientras el servidor standalone
  // de producción mantiene bloqueado .next/standalone en Windows).
  distDir: process.env.HAMMOCK_WEB_DIST_DIR || '.next',
  output: 'standalone',
  allowedDevOrigins: ['*.localhost', 'localhost'],
  images: { unoptimized: true },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
